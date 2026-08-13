"""Explicit, deterministic ProjectDocument V1 -> DirectorDocument V2 migration."""

from __future__ import annotations

import copy
import re
from typing import Any


def _text(props: dict) -> str:
    for key in ("text", "title", "value", "caption", "quote"):
        if props.get(key) not in (None, ""):
            return str(props[key])
    items = props.get("items")
    if isinstance(items, list):
        return " · ".join(str(item.get("text") if isinstance(item, dict) else item) for item in items[:5])
    return ""


def _target_type(element_type: str) -> str:
    if element_type in {"StatNumber", "ProgressBar", "ProgressRing"}: return "stat"
    if element_type in {"BarChart", "LineChart", "PieChart", "ComparisonTable", "Dashboard"}: return "chart"
    if element_type in {"ImageDisplay", "FullBleedBg"}: return "image"
    if element_type in {"CardGrid", "IconCards", "FeatureGrid", "CarouselCards", "TextCard"}: return "card"
    if element_type in {"BulletList", "NumberedList", "Timeline", "TagCloud"}: return "list"
    if element_type == "Quote": return "quote"
    return "headline" if element_type in {"BigTitle", "IconHeader", "Callout"} else "body"


def _slug(value: Any, fallback: str) -> str:
    clean = re.sub(r"[^a-zA-Z0-9_-]+", "-", str(value or fallback)).strip("-")
    return clean or fallback


def migrate_v1_to_v2(v1: dict) -> dict:
    if not isinstance(v1, dict) or not isinstance(v1.get("pages"), list) or not v1["pages"]:
        raise ValueError("ProjectDocument V1 必须包含非空 pages")
    source = copy.deepcopy(v1)
    meta = source.get("meta") or {}
    scenes, story = [], []
    cursor = 0.0
    for index, page in enumerate(source["pages"], 1):
        scene_id = f"scene-{_slug(page.get('id'), str(index))}"
        elements = page.get("elements") if isinstance(page.get("elements"), list) else []
        targets = []
        for ei, element in enumerate(elements, 1):
            props = element.get("props") if isinstance(element.get("props"), dict) else {}
            target_type = _target_type(str(element.get("type") or ""))
            content = dict(props)
            content.setdefault("text", _text(props))
            targets.append({
                "id": f"{scene_id}-target-{ei}", "type": target_type,
                "component": str(element.get("type") or "TextCard"),
                "role": "primary" if ei == 1 else "secondary", "content": content,
                "layoutHint": "hero" if ei == 1 else ("right" if ei % 2 == 0 else "left"),
                "weight": 1 if ei == 1 else 0.55, "emphasis": "contrast" if ei == 1 else "none",
            })
        if not targets:
            targets = [{"id": f"{scene_id}-target-1", "type": "headline", "role": "primary", "content": {"text": page.get("subtitle") or f"场景 {index}"}, "layoutHint": "hero", "weight": 1, "emphasis": "contrast"}]
        duration = max(2.4, float(page.get("durationSec") or 5))
        narration_text = str(page.get("narration") or "").strip()
        subtitle = str(page.get("subtitle") or narration_text).strip()
        narration = ([{"id": f"{scene_id}-n1", "text": narration_text, "startSec": 0, "endSec": duration, "emphasisWords": []}] if narration_text else [])
        captions = ([{"id": f"{scene_id}-c1", "text": subtitle, "startSec": 0.25, "endSec": max(0.8, duration - 0.15), "emphasisWords": [], "position": "bottom"}] if subtitle else [])
        establish = min(1.7, duration * 0.32)
        remaining = duration - establish
        shots = [{
            "id": f"{scene_id}-shot-1", "order": 1, "type": "establishing", "startSec": 0,
            "durationSec": establish, "framing": "wide", "primaryFocusId": targets[0]["id"],
            "camera": {"kind": "static", "intensity": 0, "moveDurationSec": 0, "easing": "none"},
            "emphasis": "contrast", "pace": "measured", "holdSec": establish,
            "focusReason": "保留旧页面主要内容并先建立空间关系", "audienceIntent": "先理解场景全貌", "semanticTrigger": "旁白开始时", "importance": "context", "targetMotion": "static",
            "narrationCueIds": [item["id"] for item in narration], "transitionToNext": "continuous_move",
        }]
        if remaining >= 0.6:
            focus = next((t for t in targets if t["type"] in {"stat", "chart", "headline"}), targets[0])
            shots.append({
                "id": f"{scene_id}-shot-2", "order": 2, "type": "push_in", "startSec": establish,
                "durationSec": remaining, "framing": "close", "primaryFocusId": focus["id"],
                "camera": {"kind": "push", "intensity": 0.42, "moveDurationSec": min(0.9, remaining * 0.35), "easing": "power3.inOut"},
                "emphasis": "dim_background", "pace": "measured", "holdSec": max(0.6, remaining - min(0.9, remaining * 0.35)),
                "focusReason": "原页面中标题、数字或图表是首要信息", "audienceIntent": "记住本场景最重要的结论", "semanticTrigger": "旁白说出核心内容时", "importance": "key", "targetMotion": "static",
                "narrationCueIds": [item["id"] for item in narration], "transitionToNext": "continuous_move",
            })
        related = index < len(source["pages"]) and _related(page, source["pages"][index])
        transition = {"type": "push" if related else "blur_crossfade", "durationSec": 0.45 if related else 0.6, "direction": "left", "easing": "power3.inOut" if related else "sine.inOut"}
        title = _text((elements[0].get("props") or {})) if elements else subtitle
        scenes.append({
            "id": scene_id, "order": index, "title": title or f"场景 {index}", "purpose": subtitle or narration_text or "推进叙事",
            "visualObjective": f"先建立全景，再将注意力引向{title or '核心观点'}", "startSec": cursor, "durationSec": duration,
            "targets": targets, "narration": narration, "captions": captions, "shots": shots, "transitionOut": transition,
        })
        story.append({"id": f"beat-{index}", "order": index, "kind": "hook" if index == 1 else ("resolution" if index == len(source["pages"]) else "development"), "summary": subtitle or title or f"段落 {index}", "emotion": "好奇" if index == 1 else "专注", "emphasisWords": [], "sceneIds": [scene_id]})
        cursor += duration - (transition["durationSec"] if index < len(source["pages"]) else 0)
    aspect = meta.get("aspect") if meta.get("aspect") in {"16:9", "9:16", "1:1"} else "16:9"
    dims = {"16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1080, 1080)}[aspect]
    return {
        "version": 2,
        "meta": {"title": meta.get("title") or "未命名视频", "topic": meta.get("topic") or "", "aspect": aspect, "fps": int(meta.get("fps") or 30), "width": dims[0], "height": dims[1], "durationSec": max(s["startSec"] + s["durationSec"] for s in scenes), "language": "zh-CN"},
        "visualIdentity": {"name": "V1 Migrated Editorial", "stylePrompt": "在保留原内容的基础上，以温暖编辑风格重新导演镜头。", "colors": {"background": "#11100E", "surface": "#211E19", "foreground": "#F4EFE5", "muted": "#BEB5A6", "accent": "#E8753D"}, "typography": {"display": "Bricolage Grotesque", "body": "IBM Plex Serif", "data": "IBM Plex Mono"}, "compositionRules": ["主焦点唯一", "保留字幕安全区", "先全景后聚焦"], "motionLanguage": ["相关内容连续移动", "重点出现后停顿", "场景之间正式转场"], "avoid": ["禁止页面翻页感", "禁止随机坐标", "禁止无限循环"]},
        "story": story, "scenes": scenes,
        "audioPlan": {"voice": "mimo_default", "speed": .92, "visualLeadSec": .35, "narrationGain": 1, "music": {"enabled": False, "assetPath": None, "volume": 0.16, "duckUnderNarration": True}, "watermark": True},
        "migration": {"sourceVersion": 1, "strategy": "page-to-continuous-scene", "warnings": []},
    }


def _related(left: dict, right: dict) -> bool:
    a = set(re.findall(r"[A-Za-z0-9\u4e00-\u9fff]{2,}", f"{left.get('subtitle','')} {left.get('narration','')}"))
    b = set(re.findall(r"[A-Za-z0-9\u4e00-\u9fff]{2,}", f"{right.get('subtitle','')} {right.get('narration','')}"))
    return bool(a & b)
