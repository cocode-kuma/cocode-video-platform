"""ProjectDocument 的 Python 侧校验/规范化/操作。

与前端 zod schema (frontend/src/remotion/schema/validate.ts) 对应。
后端做尽力而为的规范化，确保 AI 输出不会让渲染崩溃；严格校验以前端 zod 为准。
"""

import re
import uuid

from app.ai.client import AIError

_VALID_TYPES = {
    "BigTitle", "BulletList", "Quote", "StatNumber", "BarChart", "LineChart",
    "PieChart", "ProgressBar", "ComparisonTable", "IconCards", "ImageDisplay",
    "Timeline", "CarouselCards", "TwoColumn", "FullBleedBg", "CardGrid", "Dashboard",
}
_VALID_ENTER = {"fadeIn", "slideUp", "slideLeft", "scaleIn", "none"}
_ASPECT = {"16:9": (1280, 720), "9:16": (720, 1280), "1:1": (1080, 1080)}


def _short_id() -> str:
    return uuid.uuid4().hex[:8]


def _norm_style(s) -> dict:
    if not isinstance(s, dict):
        return {}
    return {str(k): v for k, v in s.items() if v is not None}


def _norm_layout(layout) -> dict:
    if not isinstance(layout, dict):
        return {"x": 0, "y": 0, "w": 100, "h": 100}

    def _f(k, d):
        try:
            v = float(layout.get(k, d))
        except (TypeError, ValueError):
            v = d
        return max(0.0, min(100.0, v))

    return {
        "x": _f("x", 0),
        "y": _f("y", 0),
        "w": max(1.0, _f("w", 100)),
        "h": max(1.0, _f("h", 100)),
    }


def _norm_animation(a) -> dict | None:
    if not isinstance(a, dict):
        return None
    enter = a.get("enter", "fadeIn")
    if enter not in _VALID_ENTER:
        enter = "fadeIn"
    out = {"enter": enter}
    if "delayFrames" in a:
        try:
            out["delayFrames"] = max(0, int(a["delayFrames"]))
        except (TypeError, ValueError):
            pass
    if "durationFrames" in a:
        try:
            out["durationFrames"] = max(1, int(a["durationFrames"]))
        except (TypeError, ValueError):
            pass
    return out


def _norm_element(el, page_id: str, idx: int) -> dict:
    if not isinstance(el, dict):
        el = {}
    eid = str(el.get("id") or f"{page_id}-e{idx}")
    etype = el.get("type")
    if etype not in _VALID_TYPES:
        etype = "BigTitle"
    return {
        "id": eid,
        "type": etype,
        "props": el.get("props") if isinstance(el.get("props"), dict) else {},
        "style": _norm_style(el.get("style")),
        "animation": _norm_animation(el.get("animation")),
        "layout": _norm_layout(el.get("layout")),
    }


def _norm_page(page, idx: int) -> dict:
    if not isinstance(page, dict):
        page = {}
    pid = str(page.get("id") or f"p{idx}")
    dur = page.get("durationSec", 5)
    try:
        dur = max(1.0, float(dur))
    except (TypeError, ValueError):
        dur = 5.0
    elems = page.get("elements")
    if not isinstance(elems, list) or not elems:
        elems = [{"type": "BigTitle", "props": {"text": page.get("title", "")}}]
    elems = [_norm_element(e, pid, i + 1) for i, e in enumerate(elems)]
    return {
        "id": pid,
        "index": idx,
        "durationSec": dur,
        "background": _norm_style(page.get("background")) or {"background": "#0f172a"},
        "elements": elems,
        "narration": str(page.get("narration", "")),
        "subtitle": str(page.get("subtitle", "")),
    }


def validate_document(data) -> dict:
    """规范化整个 ProjectDocument，补全缺失字段，重排 page.index。"""
    if not isinstance(data, dict):
        raise AIError("文档格式错误：根不是对象")
    meta = data.get("meta") if isinstance(data.get("meta"), dict) else {}
    aspect = meta.get("aspect", "16:9")
    if aspect not in _ASPECT:
        aspect = "16:9"
    w, h = _ASPECT[aspect]
    fps = meta.get("fps", 30)
    try:
        fps = max(1, int(fps))
    except (TypeError, ValueError):
        fps = 30
    meta_out = {
        "title": str(meta.get("title", "未命名视频")),
        "topic": str(meta.get("topic", "")),
        "aspect": aspect,
        "fps": fps,
        "width": int(meta.get("width", w)),
        "height": int(meta.get("height", h)),
    }
    if meta.get("themeId"):
        meta_out["themeId"] = str(meta["themeId"])

    pages = data.get("pages")
    if not isinstance(pages, list) or not pages:
        raise AIError("文档格式错误：pages 为空")
    pages_out = [_norm_page(p, i + 1) for i, p in enumerate(pages)]
    return {"version": 1, "meta": meta_out, "pages": pages_out}


# ---------- 大纲（供无目标修改调度用） ----------
def _element_label(el: dict) -> str:
    p = el.get("props") or {}
    for k in ("text", "value", "title", "caption"):
        if p.get(k):
            return str(p[k])[:24]
    if p.get("items"):
        try:
            return "、".join(str(x) for x in p["items"][:3])[:24]
        except TypeError:
            pass
    return ""


def outline(document: dict) -> str:
    """生成紧凑大纲文本，供 AI 在无目标修改时定位。"""
    lines = []
    for p in document.get("pages", []):
        lines.append(f"- 页 id={p['id']} index={p['index']} (narration: {p.get('narration','')[:30]})")
        for el in p.get("elements", []):
            label = _element_label(el)
            lines.append(f"    · 元素 id={el['id']} type={el['type']} {('文字:'+label) if label else ''}")
    return "\n".join(lines)


# ---------- 定位与替换 ----------
def find_page(document: dict, page_id: str) -> dict | None:
    for p in document.get("pages", []):
        if p.get("id") == page_id:
            return p
    return None


def find_element(document: dict, page_id: str, element_id: str) -> dict | None:
    p = find_page(document, page_id)
    if not p:
        return None
    for el in p.get("elements", []):
        if el.get("id") == element_id:
            return el
    return None


def replace_element(document: dict, page_id: str, element_id: str, new_el: dict) -> dict:
    p = find_page(document, page_id)
    if not p:
        raise AIError(f"找不到页 {page_id}")
    replaced = False
    for i, el in enumerate(p["elements"]):
        if el.get("id") == element_id:
            new_el = _norm_element(new_el, page_id, i + 1)
            new_el["id"] = element_id  # 保持 id
            p["elements"][i] = new_el
            replaced = True
            break
    if not replaced:
        raise AIError(f"找不到元素 {element_id}")
    return document


def replace_page(document: dict, page_id: str, new_page: dict) -> dict:
    for i, p in enumerate(document["pages"]):
        if p.get("id") == page_id:
            new_page = _norm_page(new_page, i + 1)
            new_page["id"] = page_id
            document["pages"][i] = new_page
            return document
    raise AIError(f"找不到页 {page_id}")


# ---------- 操作列表应用 ----------
def _renumber(document: dict) -> dict:
    for i, p in enumerate(document["pages"], 1):
        p["index"] = i
    return document


def apply_ops(document: dict, ops: list) -> dict:
    """应用无目标修改的操作列表，返回新 document（原地修改副本）。"""
    if not isinstance(ops, list):
        return document
    for op in ops:
        if not isinstance(op, dict):
            continue
        kind = op.get("op")
        if kind == "update_element":
            replace_element(document, op.get("pageId", ""), op.get("elementId", ""), op.get("element", {}))
        elif kind == "update_page":
            replace_page(document, op.get("pageId", ""), op.get("page", {}))
        elif kind == "add_page":
            after = op.get("afterPageId")
            new_page = _norm_page(op.get("page", {}), 1)
            insert_at = len(document["pages"])
            for i, p in enumerate(document["pages"]):
                if p.get("id") == after:
                    insert_at = i + 1
                    break
            new_page["id"] = str(new_page.get("id") or f"p{_short_id()}")
            document["pages"].insert(insert_at, new_page)
        elif kind == "delete_page":
            document["pages"] = [p for p in document["pages"] if p.get("id") != op.get("pageId")]
        elif kind == "move_page":
            src = op.get("pageId")
            after = op.get("afterPageId")
            src_page = find_page(document, src) if src else None
            if src_page:
                document["pages"] = [p for p in document["pages"] if p.get("id") != src]
                insert_at = len(document["pages"])
                for i, p in enumerate(document["pages"]):
                    if p.get("id") == after:
                        insert_at = i + 1
                        break
                document["pages"].insert(insert_at, src_page)
        elif kind == "update_meta":
            meta = op.get("meta", {})
            if isinstance(meta, dict):
                for k in ("title", "topic", "aspect", "themeId"):
                    if k in meta:
                        document["meta"][k] = meta[k]
                if "aspect" in meta and meta["aspect"] in _ASPECT:
                    w, h = _ASPECT[meta["aspect"]]
                    document["meta"]["aspect"] = meta["aspect"]
                    document["meta"]["width"] = w
                    document["meta"]["height"] = h
    return _renumber(document)
