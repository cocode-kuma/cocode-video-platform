"""Project 服务：CRUD + 脚本/HTML 保存 + 剪辑（删页/调序/复制）。"""

import json
import re
import uuid
from datetime import datetime

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.project import Project

_PAGE_OPEN = re.compile(r'<section\s+class="km-page"', re.IGNORECASE)
_DATA_INDEX = re.compile(r'data-index="\d+"', re.IGNORECASE)


# ---------- 基础 CRUD ----------
def create(
    title: str = "未命名视频",
    topic: str = "",
    theme: str = "商务",
) -> Project:
    db = SessionLocal()
    try:
        proj = Project(
            id=str(uuid.uuid4()),
            title=title or "未命名视频",
            topic=topic,
            theme=theme,
            subtitle_style=json.dumps(
                {
                    "enabled": True,
                    "font": "sans-serif",
                    "color": "#FFFFFF",
                    "size": 28,
                    "position": "bottom",
                    "background": "rgba(0,0,0,0.45)",
                },
                ensure_ascii=False,
            ),
        )
        db.add(proj)
        db.commit()
        db.refresh(proj)
        return proj
    finally:
        db.close()


def get(project_id: str, db: Session | None = None) -> Project | None:
    if db:
        return db.get(Project, project_id)
    db = SessionLocal()
    try:
        proj = db.get(Project, project_id)
        db.expunge_all()
        return proj
    finally:
        db.close()


def list_all(db: Session | None = None) -> list[Project]:
    if db:
        return (
            db.query(Project).order_by(Project.updated_at.desc()).limit(200).all()
        )
    db = SessionLocal()
    try:
        items = (
            db.query(Project).order_by(Project.updated_at.desc()).limit(200).all()
        )
        db.expunge_all()
        return items
    finally:
        db.close()


def update(project_id: str, **fields) -> Project | None:
    db = SessionLocal()
    try:
        proj = db.get(Project, project_id)
        if not proj:
            return None
        for k, v in fields.items():
            if v is None:
                continue
            if k == "script" and not isinstance(v, str):
                v = json.dumps(v, ensure_ascii=False)
            if k == "subtitle_style" and not isinstance(v, str):
                v = json.dumps(v, ensure_ascii=False)
            if k == "messages" and not isinstance(v, str):
                v = json.dumps(v, ensure_ascii=False)
            setattr(proj, k, v)
        proj.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(proj)
        return proj
    finally:
        db.close()


def delete(project_id: str) -> bool:
    db = SessionLocal()
    try:
        proj = db.get(Project, project_id)
        if not proj:
            return False
        db.delete(proj)
        db.commit()
        return True
    finally:
        db.close()


# ---------- 序列化 ----------
def to_dict(proj: Project) -> dict:
    def loads(s, default):
        if not s:
            return default
        try:
            return json.loads(s)
        except (json.JSONDecodeError, TypeError):
            return default

    return {
        "id": proj.id,
        "title": proj.title,
        "topic": proj.topic,
        "theme": proj.theme,
        "script": loads(proj.script, {}),
        "html": proj.html or "",
        "voice": proj.voice,
        "speed": proj.speed,
        "has_tts": proj.has_tts,
        "subtitle_style": loads(proj.subtitle_style, {}),
        "status": proj.status or "idle",
        "messages": loads(proj.messages, []),
        "created_at": proj.created_at,
        "updated_at": proj.updated_at,
    }


def save_script(project_id: str, script: dict) -> Project | None:
    title = script.get("title") or "未命名视频"
    return update(project_id, script=script, title=title)


def save_html(project_id: str, html: str) -> Project | None:
    return update(project_id, html=html)


def set_status(project_id: str, status: str) -> Project | None:
    return update(project_id, status=status)


# ---------- 剪辑：直接操作 HTML 页面结构 ----------
def split_pages(html: str) -> tuple[str, list[str], str]:
    """把 HTML 拆成 (head, [page sections], tail)。"""
    m = _PAGE_OPEN.search(html)
    if not m:
        return html, [], ""
    head = html[: m.start()]
    rest = html[m.start() :]
    parts = rest.split("</section>")
    pages = [p + "</section>" for p in parts[:-1]]
    tail = parts[-1]
    return head, pages, tail


def _renumber(pages: list[str]) -> list[str]:
    out = []
    for i, p in enumerate(pages, 1):
        if _DATA_INDEX.search(p):
            p = _DATA_INDEX.sub(f'data-index="{i}"', p, count=1)
        else:
            p = p.replace("<section", f'<section data-index="{i}"', 1)
        out.append(p)
    return out


def apply_page_action(
    project_id: str, action: str, index: int, target: int | None = None
) -> Project | None:
    """对 HTML 与脚本同步执行删页/调序/复制。"""
    proj = get(project_id)
    if not proj or not proj.html:
        return None

    head, pages, tail = split_pages(proj.html)
    if not pages or index < 1 or index > len(pages):
        return None
    i = index - 1

    if action == "delete":
        del pages[i]
    elif action == "move":
        t = (target or 1) - 1
        t = max(0, min(t, len(pages) - 1))
        page = pages.pop(i)
        pages.insert(t, page)
    elif action == "duplicate":
        page = pages[i]
        insert_at = i + 1
        pages.insert(insert_at, page)
    else:
        return None

    pages = _renumber(pages)
    new_html = head + "".join(pages) + tail

    # 同步脚本
    script = to_dict(proj).get("script", {})
    sp = script.get("pages", [])
    if isinstance(sp, list) and 0 <= i < len(sp):
        if action == "delete":
            del sp[i]
        elif action == "move":
            t = (target or 1) - 1
            t = max(0, min(t, len(sp) - 1))
            it = sp.pop(i)
            sp.insert(t, it)
        elif action == "duplicate":
            sp.insert(i + 1, dict(sp[i]))
        for n, p in enumerate(sp, 1):
            p["index"] = n
        script["pages"] = sp

    return update(project_id, html=new_html, script=script)
