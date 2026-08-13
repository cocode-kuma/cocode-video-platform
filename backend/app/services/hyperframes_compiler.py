"""Deterministic DirectorDocument V2 -> HyperFrames project compiler."""

from __future__ import annotations

import html
import hashlib
import json
import math
import re
import shutil
import wave
from pathlib import Path
from typing import Any

from app.ai.director_schema import validate_director_document
from app.core.config import MEDIA_DIR
from app.services.hyperframes_components import render_component
from app.services.hyperframes_effects import TRANSITION_TYPES, compile_transition, motion_tween

HYPERFRAMES_VERSION = "0.7.107"


def project_dir(project_id: str) -> Path:
    if not project_id or any(ch not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_" for ch in project_id):
        raise ValueError("非法项目 id")
    root = (MEDIA_DIR / project_id / "hyperframes").resolve()
    allowed = MEDIA_DIR.resolve()
    if allowed not in root.parents:
        raise ValueError("项目路径越界")
    return root


def compile_project(project_id: str, document: dict, *, affected_scene_ids: set[str] | None = None) -> dict:
    doc = validate_director_document(document)
    require_ai_authored_scenes(doc)
    root = project_dir(project_id)
    compositions = root / "compositions"
    assets = root / "assets"
    renders = root / "renders"
    logs = root / "logs"
    for folder in (compositions, assets, renders, logs):
        folder.mkdir(parents=True, exist_ok=True)
    gsap_source = Path(__file__).resolve().parents[3] / "frontend" / "node_modules" / "gsap" / "dist" / "gsap.min.js"
    if not gsap_source.exists():
        raise RuntimeError("缺少本地 GSAP 运行时，请在 frontend 安装依赖")
    shutil.copy2(gsap_source, assets / "gsap.min.js")

    changed = []
    for scene in doc["scenes"]:
        path = compositions / f"{scene['id']}.html"
        if affected_scene_ids is None or scene["id"] in affected_scene_ids or not path.exists():
            _write_text(path, _scene_html(doc, scene))
            changed.append(scene["id"])
    expected = {f"{scene['id']}.html" for scene in doc["scenes"]}
    for stale in compositions.glob("*.html"):
        if stale.name not in expected:
            stale.unlink()

    _copy_audio_assets(project_id, doc, assets)
    _copy_visual_assets(project_id, doc, assets)
    _write_text(root / "DESIGN.md", design_markdown(doc))
    _write_text(root / "director.json", json.dumps(doc, ensure_ascii=False, indent=2))
    _write_text(root / "index.html", _root_html(doc, root))
    _write_text(root / "hyperframes.json", json.dumps({"version": 1, "entry": "index.html", "media": {"autoProxy": True}, "quality": {"captionZone": "x0=0;y0=.80;x1=1;y1=1;severity=warning;seek=.5,1"}}, ensure_ascii=False, indent=2))
    _write_text(root / "meta.json", json.dumps({"name": _slug(doc["meta"]["title"]), "title": doc["meta"]["title"], "schemaVersion": 2}, ensure_ascii=False, indent=2))
    _write_text(root / "package.json", json.dumps({"name": _slug(doc["meta"]["title"]), "private": True, "type": "module", "scripts": {"dev": f"npx --yes hyperframes@{HYPERFRAMES_VERSION} preview", "check": f"npx --yes hyperframes@{HYPERFRAMES_VERSION} check", "render": f"npx --yes hyperframes@{HYPERFRAMES_VERSION} render"}}, ensure_ascii=False, indent=2))
    compilation_hash = _compilation_hash(root)
    manifest = {"schemaVersion": 2, "compilerVersion": "2.0.0", "projectId": project_id, "durationSec": doc["meta"]["durationSec"], "fps": doc["meta"]["fps"], "compositionCount": len(doc["scenes"]) + 1, "changedScenes": changed, "entry": "index.html", "compilationHash": compilation_hash}
    _write_text(root / "project.json", json.dumps(manifest, ensure_ascii=False, indent=2))
    return {**manifest, "projectDir": str(root), "previewPath": f"/api/hyperframes/{project_id}/hyperframes/index.html"}


def require_ai_authored_scenes(document: dict) -> None:
    """New projects must never silently fall back to the V1 compatibility renderer."""
    doc = validate_director_document(document)
    if doc.get("migration") is None:
        missing = [scene["id"] for scene in doc["scenes"] if not scene.get("hyperframes")]
        if missing: raise ValueError("新项目缺少 AI 原生 HyperFrames 场景源码：" + ", ".join(missing))


def design_markdown(doc: dict) -> str:
    identity = doc["visualIdentity"]
    colors, typography = identity["colors"], identity["typography"]
    lines = [f"# {identity['name']}", "", "## Style Prompt", "", identity["stylePrompt"], "", "## Colors", ""]
    lines += [f"- {key}: `{value}`" for key, value in colors.items()]
    lines += ["", "## Typography", "", f"- Display: {typography['display']}", f"- Body: {typography['body']}", f"- Data: {typography['data']}", "", "## Composition Rules", ""]
    lines += [f"- {item}" for item in identity["compositionRules"]]
    lines += ["", "## Motion Language", ""] + [f"- {item}" for item in identity["motionLanguage"]]
    lines += ["", "## What NOT to Do", ""] + [f"- {item}" for item in identity["avoid"]]
    return "\n".join(lines) + "\n"


def camera_target(target: dict, framing: str, width: int, height: int, intensity: float) -> dict[str, float]:
    """Semantic target -> deterministic camera transform; AI never supplies coordinates."""
    hint = target.get("layoutHint", "center")
    anchors = {
        "hero": (0.40, 0.43), "left": (0.29, 0.48), "right": (0.71, 0.48),
        "top": (0.50, 0.29), "bottom": (0.50, 0.66), "center": (0.50, 0.48),
        "data": (0.65, 0.44), "full": (0.50, 0.50),
    }
    ax, ay = anchors.get(hint, anchors["center"])
    base_scale = {"extreme_wide": 0.94, "wide": 1.0, "medium": 1.10, "close": 1.25, "extreme_close": 1.42}.get(framing, 1.1)
    scale = 1 + (base_scale - 1) * max(0, min(1, intensity or 0.35)) / 0.35 if base_scale > 1 else base_scale
    scale = max(0.94, min(1.10, scale))
    x = max(-width * .035, min(width * .035, (0.5 - ax) * width * .18))
    y = max(-height * .025, min(height * .025, (0.5 - ay) * height * .14))
    return {"x": round(x, 2), "y": round(y, 2), "scale": round(scale, 4)}


def quality_analysis(document: dict) -> dict:
    doc = validate_director_document(document)
    issues: list[dict[str, Any]] = []
    for si, scene in enumerate(doc["scenes"]):
        target_ids = {target["id"] for target in scene["targets"]}
        authored_gsap = (scene.get("hyperframes") or {}).get("gsap", "")
        exact_targets = "|".join(re.escape(target_id) for target_id in target_ids)
        entrance_calls = len(re.findall(
            rf"\btl\.(?:from|fromTo)\s*\(\s*['\"]#(?:{exact_targets})['\"]\s*,",
            authored_gsap,
        )) if exact_targets else 0
        if entrance_calls > 1:
            issues.append(_issue("error", "multiple_scene_entrances", scene["id"], None, "场景包含多轮 AI 入场；整场只能有一次建立动作"))
        if entrance_calls and (re.search(r"stagger\s*:\s*(?:0?\.[1-9]|[1-9])", authored_gsap) or re.search(r"stagger\s*:\s*\{[^}]*each\s*:\s*(?:0?\.[1-9]|[1-9])", authored_gsap)):
            issues.append(_issue("error", "waterfall_scene_build", scene["id"], None, "场景目标不得按顺序轮流出现；总错峰窗口必须不超过 0.18 秒"))
        for target in scene["targets"]:
            if len(str(target.get("motionReason") or "").strip()) < 4:
                issues.append(_issue("error", "missing_motion_reason", scene["id"], None, f"AI 未说明目标 {target['id']} 的动效理由"))
        for shot in scene["shots"]:
            if shot["primaryFocusId"] not in target_ids:
                issues.append(_issue("error", "missing_focus", scene["id"], shot["id"], "镜头主焦点不存在"))
            move = shot["camera"]["moveDurationSec"]
            intensity = shot["camera"]["intensity"]
            if move and intensity / move > 1.15:
                issues.append(_issue("error", "camera_too_fast", scene["id"], shot["id"], "镜头移动过快"))
            if shot["holdSec"] < (0.65 if any(t["id"] == shot["primaryFocusId"] and t["type"] in {"stat", "chart", "headline"} for t in scene["targets"]) else 0.35):
                issues.append(_issue("error", "missing_hold", scene["id"], shot["id"], "重要内容没有足够阅读停顿"))
            if shot["durationSec"] - move - shot["holdSec"] > 1.2:
                issues.append(_issue("warning", "dead_zone", scene["id"], shot["id"], "镜头存在无意义动画死区"))
            for field in ("focusReason", "audienceIntent", "semanticTrigger"):
                if len(str(shot.get(field) or "").strip()) < 4:
                    issues.append(_issue("error", "missing_director_intent", scene["id"], shot["id"], f"AI 导演未说明 {field}"))
            if shot["type"] == "follow" and shot.get("targetMotion") == "static":
                issues.append(_issue("error", "follow_without_target_motion", scene["id"], shot["id"], "目标跟随镜头必须包含确定性目标运动"))
        if si < len(doc["scenes"]) - 1 and not scene.get("transitionOut"):
            issues.append(_issue("error", "missing_transition", scene["id"], None, "场景间缺少正式转场"))
        if si < len(doc["scenes"]) - 1:
            transition = scene["transitionOut"]
            if transition["type"] not in TRANSITION_TYPES:
                issues.append(_issue("error", "unsupported_transition", scene["id"], None, "转场不在 HyperFrames 能力目录中"))
            if len(str(transition.get("reason") or "").strip()) < 4:
                issues.append(_issue("error", "missing_transition_reason", scene["id"], None, "AI 未说明转场选择理由"))
        for caption in scene["captions"]:
            if caption["endSec"] - caption["startSec"] < max(0.65, len(caption["text"]) / 16):
                issues.append(_issue("warning", "caption_too_fast", scene["id"], caption["id"], "字幕阅读时间偏短"))
    transitions = [scene["transitionOut"] for scene in doc["scenes"][:-1]]
    if len(transitions) >= 3:
        primary = sum(item.get("role") == "primary" for item in transitions) / len(transitions)
        if not .5 <= primary <= .8:
            issues.append(_issue("warning", "transition_language_inconsistent", doc["scenes"][0]["id"], None, "主转场应承担约 60-70% 的场景衔接，当前视觉语言可能过散"))
    return {"passed": not any(i["severity"] == "error" for i in issues), "issues": issues, "summary": {"errors": sum(i["severity"] == "error" for i in issues), "warnings": sum(i["severity"] == "warning" for i in issues)}}


def audio_timing_issues(project_id: str, document: dict) -> list[dict[str, Any]]:
    """Detect narration that would be cut by the next scene or final frame."""
    doc = validate_director_document(document)
    media = MEDIA_DIR / project_id
    issues: list[dict[str, Any]] = []
    for index, scene in enumerate(doc["scenes"]):
        # Only audit user/generated narration. Compiler-created silence in the
        # project assets is a placeholder and must not block an unvoiced draft.
        audio = media / f'narration-{scene["id"]}.wav'
        if not audio.exists():
            continue
        duration = _wav_duration(audio)
        if duration <= .1:
            continue
        cue_start = min((float(cue["startSec"]) for cue in scene.get("narration", []) if cue.get("text")), default=0.0)
        boundary = doc["scenes"][index + 1]["startSec"] if index + 1 < len(doc["scenes"]) else scene["startSec"] + scene["durationSec"]
        available = boundary - (scene["startSec"] + cue_start)
        if duration > available + .03:
            issues.append(_issue("error", "narration_truncated", scene["id"], None, f"配音长 {duration:.2f} 秒，但场景仅剩 {available:.2f} 秒；请延长镜头或降低语速"))
    return issues


def _issue(severity: str, code: str, scene_id: str, shot_id: str | None, message: str) -> dict:
    return {"severity": severity, "code": code, "sceneId": scene_id, "shotId": shot_id, "message": message}


def _root_html(doc: dict, root: Path) -> str:
    meta, colors = doc["meta"], doc["visualIdentity"]["colors"]
    clips = []
    transitions = []
    transition_overlays = []
    transition_css = []
    for idx, scene in enumerate(doc["scenes"]):
        # HyperFrames transition contract: scene 1 is visible in static CSS;
        # every later scene is hidden before its sub-composition can paint.
        # The inline value prevents a one-frame FOUC before GSAP applies the
        # transition's from-state in preview and parallel render workers.
        initial_style = "" if idx == 0 else ' style="opacity:0"'
        clips.append(f'<div id="clip-{scene["id"]}" class="scene-clip"{initial_style} data-layout-allow-overlap data-layout-allow-overflow data-layout-allow-occlusion data-composition-id="{scene["id"]}" data-composition-src="compositions/{scene["id"]}.html" data-start="{scene["startSec"]:.3f}" data-duration="{scene["durationSec"]:.3f}" data-width="{meta["width"]}" data-height="{meta["height"]}" data-track-index="{1 + idx % 2}"></div>')
        if idx:
            previous = doc["scenes"][idx - 1]
            tr = previous["transitionOut"]
            start = scene["startSec"]
            overlay, css, tween = compile_transition(previous["id"], scene["id"], tr, start, meta["width"], meta["height"], idx)
            transition_overlays.append(overlay); transition_css.append(css); transitions.append(tween)
    audio = _audio_clips(doc, root)
    watermark = f'<div id="watermark" data-start="0" data-duration="{meta["durationSec"]:.3f}" data-track-index="9">COCODE · HYPERFRAMES</div>' if doc["audioPlan"]["watermark"] else ""
    hidden_scene_css = "".join(f'#clip-{scene["id"]}{{opacity:0}}' for scene in doc["scenes"][1:])
    return f'''<!doctype html><html lang="{_e(meta['language'])}"><head><meta charset="UTF-8"><meta name="viewport" content="width={meta['width']}, height={meta['height']}"><script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script><style>*{{box-sizing:border-box}}html,body{{margin:0;width:{meta['width']}px;height:{meta['height']}px;overflow:hidden;background:{colors['background']}}}#root{{position:relative;width:100%;height:100%;overflow:hidden}}.scene-clip{{position:absolute;inset:0;width:100%;height:100%;will-change:transform,filter,opacity}}{hidden_scene_css}#watermark{{position:absolute;right:32px;top:26px;z-index:90;color:{colors['foreground']};opacity:.46;font:700 16px Consolas,monospace;letter-spacing:.08em}}{''.join(transition_css)}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="{meta['durationSec']:.3f}" data-width="{meta['width']}" data-height="{meta['height']}" data-fps="{meta['fps']}">{''.join(clips)}{''.join(transition_overlays)}{audio}{watermark}</div><script>window.__timelines=window.__timelines||{{}};const tl=gsap.timeline({{paused:true}});{''.join(transitions)}window.__timelines["main"]=tl;</script></body></html>'''


def _scene_html(doc: dict, scene: dict) -> str:
    meta, identity = doc["meta"], doc["visualIdentity"]
    colors, fonts = identity["colors"], identity["typography"]
    authored = scene.get("hyperframes")
    targets = authored["html"] if authored else "".join(_target_html(target) for target in scene["targets"])
    caption_style = doc["audioPlan"]["captionStyle"]
    caption_pos = {"top": f"top:{80 if meta['aspect']=='16:9' else 150}px;bottom:auto", "center": "top:46%;bottom:auto", "bottom": f"bottom:{80 if meta['aspect']=='16:9' else 170}px"}[caption_style["position"]]
    caption_font = {"identity": _css(fonts["body"]), "sans-serif": "Microsoft YaHei", "serif": "SimSun", "monospace": _css(fonts["data"])}[caption_style["font"]]
    caption_span_style = f"background:{_css(caption_style['background'])};color:{caption_style['color']};font-size:{caption_style['size']}px;font-family:'{caption_font}';white-space:pre-line"
    captions = "" if not caption_style["enabled"] else "".join(f'<div id="{_e(c["id"])}" class="caption" data-layout-allow-occlusion style="{caption_pos}" data-caption-start="{c["startSec"]}" data-caption-end="{c["endSec"]}"><span style="{caption_span_style}">{_e(c["text"])}</span></div>' for c in scene["captions"])
    entrance = []
    authored_gsap = authored["gsap"] if authored else ""
    shot_timing = json.dumps({shot["id"]: {"start": shot["startSec"], "lead": shot.get("anticipationSec", .35)} for shot in scene["shots"]}, ensure_ascii=False)
    semantic_runtime = f'''const SHOT_TIMING={shot_timing};function semanticAt(id){{const cue=SHOT_TIMING[id];if(!cue)return .08;return Math.max(.08,Number(cue.start)-Number(cue.lead));}}'''
    # Exactly one owner may establish a scene. If AI source contains an
    # entrance tween it owns the whole build; presets must not replay it.
    target_pattern = "|".join(re.escape(target["id"]) for target in scene["targets"])
    # Internal animation such as "#stat i" is preserved and may run alongside
    # the runtime build. Only an exact target-wrapper selector owns the scene
    # entrance and suppresses wrapper presets.
    authored_owns_entrance = bool(target_pattern and re.search(
        rf"\btl\.(?:from|fromTo)\s*\(\s*['\"]#(?:{target_pattern})['\"]\s*,",
        authored_gsap,
    ))
    for idx, target in enumerate(scene["targets"]):
        selector = f'#{target["id"]}'
        if not authored_owns_entrance:
            entrance.append(motion_tween(selector, target.get("motionPreset", "auto"), target.get("component", "TextCard"), idx, target.get("role", "secondary")))
    shots = []
    for shot in scene["shots"]:
        start, move = shot["startSec"], shot["camera"]["moveDurationSec"]
        visual_start = max(0.08, start - float(shot.get("anticipationSec") or .35)) if shot["order"] > 1 else start
        focus_start = max(start, 0.95) if shot["order"] == 1 else visual_start
        payload = json.dumps({
            **{k: shot[k] for k in ("type", "framing", "primaryFocusId", "targetMotion", "importance")},
            "camera": {"intensity": shot["camera"]["intensity"]},
        }, ensure_ascii=False)
        shots.append(f'addShot(tl,{payload},{visual_start},{move},"{shot["camera"]["easing"]}");')
        shots.append(f'focusTargets(tl,{payload},{focus_start},{max(.45, min(1.1, move or .65))});')
    caption_tweens = []
    for caption in scene["captions"] if caption_style["enabled"] else []:
        start, end = caption["startSec"], min(scene["durationSec"], caption["endSec"])
        caption_tweens.append(f'tl.fromTo("#{caption["id"]}",{{opacity:0,y:18}},{{opacity:1,y:0,duration:.24,ease:"power2.out"}},{start});tl.to("#{caption["id"]}",{{opacity:0,scale:.98,duration:.12,ease:"power2.in"}},{max(start + .25, end - .12)});tl.set("#{caption["id"]}",{{opacity:0}},{end});')
    final_exit = ""
    if scene["order"] == len(doc["scenes"]):
        final_exit = f'tl.to(".scene-content",{{opacity:0,duration:.55,ease:"power2.in"}},{max(.2, scene["durationSec"] - .55)});'
    # Captions are overlays. Keep hero layouts optically centered instead of
    # reserving an asymmetric bottom block that pushes the whole scene upward.
    safe_bottom = max(72, meta["height"] * .075)
    shot_runtime = _shot_runtime(meta["width"], meta["height"])
    authored_css = ("#camera{display:block;width:100%;height:100%}" + authored["css"]) if authored else ""
    captions += f"<style>{authored_css}.eyebrow{{position:relative;z-index:30}}</style>"
    entrance.insert(0, shot_runtime + semantic_runtime + authored_gsap)
    return f'''<template id="{scene['id']}-template"><div id="comp-{scene['id']}" data-composition-id="{scene['id']}" data-width="{meta['width']}" data-height="{meta['height']}" data-duration="{scene['durationSec']:.3f}"><style>#{"comp-" + scene['id']}{{position:relative;width:{meta['width']}px;height:{meta['height']}px;overflow:hidden;background:{colors['background']};color:{colors['foreground']};font-family:"{_css(fonts['body'])}",serif}}#{"comp-" + scene['id']} .scene-content{{position:absolute;inset:0;width:100%;height:100%;padding:{max(72, meta['height'] * .075):.0f}px {max(80, meta['width'] * .075):.0f}px {safe_bottom}px;display:flex;flex-direction:column;justify-content:center;gap:26px;overflow:hidden;background:radial-gradient(circle at 74% 30%,{colors['surface']} 0,{colors['background']} 58%)}}.eyebrow{{font:700 19px "{_css(fonts['data'])}",monospace;letter-spacing:.14em;color:{colors['accent']};text-transform:uppercase}}#camera{{width:100%;height:100%;display:grid;grid-template-columns:1.15fr .85fr;grid-template-rows:auto 1fr;gap:28px;align-items:center;transform-origin:center center;will-change:transform}}.target{{min-width:0;padding:24px 28px;border:1px solid {colors['surface']};border-radius:24px;background:{colors['surface']};will-change:transform,opacity,filter}}.target--primary,.target--hero{{grid-row:1 / 3;background:transparent;border:0;padding:0}}.target--headline h2,.target--primary h2{{font:900 clamp(72px,7vw,142px)/.92 "{_css(fonts['display'])}",sans-serif;letter-spacing:-.045em;margin:0;max-width:12ch}}.target h3{{font:800 clamp(34px,3vw,62px)/1 "{_css(fonts['display'])}",sans-serif;margin:0 0 12px}}.target p,.target li{{font-size:clamp(24px,2vw,38px);line-height:1.35;margin:0;color:{colors['muted']}}}.target--stat .value{{font:900 clamp(92px,10vw,190px)/.9 "{_css(fonts['data'])}",monospace;color:{colors['accent']};font-variant-numeric:tabular-nums}}.target--chart .bars{{display:flex;align-items:end;gap:18px;height:210px}}.target--chart i{{flex:1;background:{colors['accent']};min-height:20px;border-radius:8px 8px 2px 2px}}.caption{{position:absolute;left:0;right:0;bottom:{80 if meta['aspect']=='16:9' else 170}px;z-index:20;display:flex;justify-content:center;padding:0 8%;opacity:0;pointer-events:none}}.caption span{{max-width:82%;padding:13px 22px;border-radius:14px;background:{colors['background']}E8;color:{colors['foreground']};font:700 clamp(28px,2.4vw,48px)/1.3 "{_css(fonts['body'])}",serif;text-align:center;box-shadow:0 12px 40px #0008}}.grain{{position:absolute;inset:-20%;opacity:.08;background-image:repeating-radial-gradient(circle at 20% 30%,{colors['foreground']} 0 1px,transparent 1px 5px);pointer-events:none}}</style><div class="scene-content"><div class="grain" data-layout-ignore></div><div class="eyebrow">{scene['order']:02d} · {_e(scene['visualObjective'])}</div><div id="camera">{targets}</div></div>{captions}<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script><script>window.__timelines=window.__timelines||{{}};const tl=gsap.timeline({{paused:true}});{''.join(entrance)}{''.join(shots)}{''.join(caption_tweens)}{final_exit}window.__timelines["{scene['id']}"]=tl;</script></div></template>'''


def _target_html(target: dict) -> str:
    content, kind = target["content"], target["type"]
    cls = f'target target--{kind} target--{target.get("role", "secondary")} target--{target.get("layoutHint", "center")}'
    body = render_component(target.get("component", "TextCard"), content, Path(target["assetPath"]).name if target.get("assetPath") else None)
    return f'<div id="{_e(target["id"])}" class="{cls}" data-component="{_e(target.get("component"))}" data-weight="{target.get("weight",.6)}">{body}</div>'


def _shot_runtime(width: int, height: int) -> str:
    """DOM-bound camera engine. Actual element bounds determine framing."""
    return f'''const VIEW_W={width},VIEW_H={height};
function allTargets(){{return Array.from(document.querySelectorAll('[data-visual-target]'));}}
function targetFor(id){{return document.getElementById(id)||document.querySelector('[data-visual-target="'+id+'"]');}}
function frameFor(el,framing,intensity){{
 const camera=document.querySelector('#camera'),r=el.getBoundingClientRect(),c=camera.getBoundingClientRect();
 const fill=Math.min((VIEW_W*.92)/Math.max(r.width,1),(VIEW_H*.88)/Math.max(r.height,1));
 const base={{extreme_wide:1,wide:1,medium:1.22,close:1.48,extreme_close:1.72}}[framing]||1.35;
 const strength=Math.max(0,Math.min(1,Number(intensity)||0));
 const focusFloor={{medium:.58,close:.76,extreme_close:.9}}[framing]||.68;
 const mix=Math.max(focusFloor,strength),s=Math.min(4.2,base+(Math.max(base,fill)-base)*mix);
 const cx=VIEW_W*.5,cy=VIEW_H*.50,tx=r.left+r.width/2,ty=r.top+r.height/2;
 return {{x:(cx-tx)*s,y:(cy-ty)*s,scale:s}};
}}
function focusTargets(tl,shot,start,duration){{
 const overview=shot.type==='establishing'||shot.type==='pull_out'||shot.framing==='extreme_wide'||shot.framing==='wide';
 const strength=Math.max(0,Math.min(1,Number(shot.camera&&shot.camera.intensity)||0));
 // Focus is established by the physical camera frame, not an editor-like selection border.
 // The tiny scale lift gives the hero content life without competing with the camera move.
 allTargets().forEach(node=>{{const active=node===targetFor(shot.primaryFocusId);tl.to(node,overview?{{opacity:1,scale:1,duration,ease:'power3.inOut',overwrite:'auto'}}:active?{{opacity:1,scale:1.008+strength*.018,duration,ease:'power3.inOut',overwrite:'auto'}}:{{opacity:1,scale:1,duration,ease:'power3.inOut',overwrite:'auto'}},start);}});
}}
function addShot(tl,shot,start,move,ease){{const el=targetFor(shot.primaryFocusId);if(!el)return;const f=frameFor(el,shot.framing,shot.camera&&shot.camera.intensity),d=Math.max(.01,move),camera=document.querySelector('#camera'),smooth='power3.inOut';
switch(shot.type){{
case'establishing':tl.to(camera,{{x:0,y:0,scale:1,duration:d,ease:smooth,overwrite:'auto'}},start);break;
case'push_in':tl.to(camera,{{...f,duration:d,ease:smooth,overwrite:'auto'}},start);break;
case'pull_out':tl.to(camera,{{x:0,y:0,scale:1,duration:d,ease:smooth,overwrite:'auto'}},start);break;
case'pan':tl.to(camera,{{...f,duration:d,ease:smooth,overwrite:'auto'}},start);break;
case'follow':{{const path={{lateral_explore:{{x:160,y:0}},rise:{{x:0,y:-120}},approach:{{x:0,y:0,scale:1.08}},arc:{{x:130,y:-80,rotation:2}}}}[shot.targetMotion]||{{x:120,y:0}};tl.to(el,{{...path,duration:d,ease:smooth,overwrite:'auto'}},start);tl.to(camera,{{x:f.x-(path.x||0)*f.scale,y:f.y-(path.y||0)*f.scale,scale:f.scale,duration:d,ease:smooth,overwrite:'auto'}},start);break;}}
case'data_reveal':tl.fromTo(el,{{clipPath:'inset(0 100% 0 0)'}},{{clipPath:'inset(0 0% 0 0)',duration:d,ease:smooth}},start);tl.to(camera,{{...f,duration:d,ease:smooth,overwrite:'auto'}},start);break;
case'focus_hold':tl.to(camera,{{...f,duration:Math.max(.5,Math.min(d,.9)),ease:smooth,overwrite:'auto'}},start);break;
case'comparison':tl.to(camera,{{...f,duration:d,ease:smooth,overwrite:'auto'}},start);break;
case'continuous':tl.to(camera,{{...f,duration:d,ease:smooth,overwrite:'auto'}},start);break;
default:tl.to(camera,{{...f,duration:d,ease:smooth,overwrite:'auto'}},start);
}}}}'''


def _audio_clips(doc: dict, root: Path) -> str:
    clips = []
    for index, scene in enumerate(doc["scenes"]):
        path = f'assets/narration-{scene["id"]}.wav'
        cue_start = min((float(cue["startSec"]) for cue in scene.get("narration", []) if cue.get("text")), default=0.0)
        audio_start = scene["startSec"] + cue_start
        next_start = doc["scenes"][index + 1]["startSec"] if index + 1 < len(doc["scenes"]) else scene["startSec"] + scene["durationSec"]
        slot_duration = max(.1, next_start - audio_start)
        audio_duration = min(slot_duration, _wav_duration(root / path))
        clips.append(f'<audio id="audio-{scene["id"]}" data-start="{audio_start:.3f}" data-duration="{audio_duration:.3f}" data-track-index="4" src="{path}" data-volume="{doc["audioPlan"]["narrationGain"]}"></audio>')
    music = doc["audioPlan"]["music"]
    if music["enabled"] and music.get("assetPath"):
        clips.append(f'<audio id="music" data-start="0" data-duration="{doc["meta"]["durationSec"]:.3f}" data-track-index="5" src="assets/music{Path(music["assetPath"]).suffix}" data-volume="{music["volume"]}"></audio>')
    return "".join(clips)


def _copy_audio_assets(project_id: str, doc: dict, assets: Path) -> None:
    media = MEDIA_DIR / project_id
    for scene in doc["scenes"]:
        candidates = [media / f'narration-{scene["id"]}.wav', media / f'scene_{scene["order"]}.wav', media / f'page_{scene["order"]}.wav']
        src = next((p for p in candidates if p.exists()), None)
        dst = assets / f'narration-{scene["id"]}.wav'
        if src:
            shutil.copy2(src, dst)
        elif not dst.exists():
            _write_silence_wav(dst, scene["durationSec"])
    music = doc["audioPlan"]["music"]
    if music["enabled"] and music.get("assetPath"):
        src = (media / music["assetPath"]).resolve()
        if media.resolve() not in src.parents or not src.is_file():
            raise ValueError("音乐资源路径非法或不存在")
        shutil.copy2(src, assets / f"music{src.suffix}")


def _wav_duration(path: Path) -> float:
    try:
        with wave.open(str(path), "rb") as wav: return wav.getnframes() / wav.getframerate()
    except (OSError, wave.Error, ZeroDivisionError): return 0.1


def _copy_visual_assets(project_id: str, doc: dict, assets: Path) -> None:
    media = (MEDIA_DIR / project_id).resolve()
    for scene in doc["scenes"]:
        for target in scene["targets"]:
            relative = target.get("assetPath")
            if not relative: continue
            source = (media / relative).resolve()
            if media not in source.parents or not source.is_file():
                raise ValueError(f"视觉资源不存在或路径非法：{relative}")
            shutil.copy2(source, assets / source.name)


def _write_silence_wav(path: Path, duration: float) -> None:
    import wave
    frames = min(math.ceil(duration * 8000), 8 * 60 * 8000)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(8000); wav.writeframes(b"\0\0" * frames)


def _write_text(path: Path, content: str) -> None:
    content = content.replace("https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js", "assets/gsap.min.js")
    if path.parent.name == "compositions":
        content = content.replace("<style>", "<style>@font-face{font-family:'HF Body';src:local('Microsoft YaHei')}@font-face{font-family:'HF Display';src:local('Microsoft YaHei')}@font-face{font-family:'HF Data';src:local('Consolas')}")
        content = content.replace('font-family:"IBM Plex Serif",serif', 'font-family:"HF Body",serif').replace('"Bricolage Grotesque",sans-serif', '"HF Display",sans-serif').replace('"IBM Plex Mono",monospace', '"HF Data",monospace')
        content = content.replace('max-width:12ch', 'max-width:12ch;min-height:1.35em;display:flex;align-items:center')
        content = content.replace('font:900 clamp(92px,10vw,190px)/.9', 'font:900 clamp(92px,9vw,170px)/1.08')
        content = content.replace('</style>', '.target img{display:block;width:100%;height:100%;max-height:520px;object-fit:cover;border-radius:20px}</style>')
    path.write_text(content, encoding="utf-8", newline="\n")


def _compilation_hash(root: Path) -> str:
    digest = hashlib.sha256()
    paths = [root / "index.html", root / "director.json", root / "DESIGN.md", root / "hyperframes.json", *sorted((root / "compositions").glob("*.html")), *sorted((root / "assets").glob("*"))]
    for path in paths:
        if path.is_file():
            digest.update(path.relative_to(root).as_posix().encode())
            digest.update(path.read_bytes())
    return digest.hexdigest()


def _e(value: Any) -> str:
    return html.escape(str(value or ""), quote=True)


def _css(value: Any) -> str:
    return str(value or "").replace('"', "").replace(";", "")


def _slug(value: Any) -> str:
    import re
    slug = re.sub(r"[^a-z0-9-]+", "-", str(value).lower()).strip("-")
    return slug or "cocode-hyperframes-video"
