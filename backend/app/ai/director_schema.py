"""DirectorDocument Schema V2.

The document describes story intent, continuous scenes and camera decisions.  It
deliberately contains no element coordinates or per-element entrance delays;
those are deterministic compiler concerns.
"""

from __future__ import annotations

import copy
import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator

from app.ai.client import AIError

Aspect = Literal["16:9", "9:16", "1:1"]
ShotType = Literal[
    "establishing", "push_in", "pull_out", "pan", "follow", "data_reveal",
    "focus_hold", "comparison", "continuous",
]
Framing = Literal["extreme_wide", "wide", "medium", "close", "extreme_close"]
Pace = Literal["restrained", "calm", "measured", "energetic", "urgent"]
TargetType = Literal["headline", "body", "stat", "chart", "image", "card", "list", "quote", "background"]
ComponentKind = Literal[
    "BigTitle", "BulletList", "Quote", "TextCard", "IconHeader", "NumberedList", "Callout",
    "StatNumber", "BarChart", "LineChart", "PieChart", "ProgressBar", "ProgressRing", "ComparisonTable",
    "IconCards", "ImageDisplay", "Timeline", "CarouselCards", "FeatureGrid", "TagCloud",
    "TwoColumn", "FullBleedBg", "CardGrid", "Dashboard", "Divider",
    "AnimatedScene", "ParticleField", "TextReveal", "WaveBackground",
]
TransitionType = Literal[
    "crossfade", "push", "vertical_push", "elastic_push", "squeeze",
    "blur_crossfade", "focus_pull", "color_dip", "zoom_through", "zoom_out",
    "circle_iris", "diagonal_split", "shutter", "light_leak", "overexposure",
    "glitch", "grid_dissolve",
]
MotionPreset = Literal[
    "auto", "fade_rise", "slide_left", "slide_right", "scale_reveal",
    "mask_reveal", "type_reveal", "data_count", "chart_grow", "soft_drift", "none",
]

ASPECT_DIMENSIONS: dict[str, tuple[int, int]] = {
    "16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1080, 1080),
}


class DirectorModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class VideoMeta(DirectorModel):
    title: str = "未命名视频"
    topic: str = ""
    aspect: Aspect = "16:9"
    fps: int = Field(default=30, ge=1, le=120)
    width: int = Field(default=1920, ge=320, le=7680)
    height: int = Field(default=1080, ge=320, le=7680)
    durationSec: float = Field(default=1, gt=0)
    language: str = "zh-CN"


class ColorSystem(DirectorModel):
    background: str = "#11100E"
    surface: str = "#211E19"
    foreground: str = "#F4EFE5"
    muted: str = "#BEB5A6"
    accent: str = "#E8753D"

    @field_validator("background", "surface", "foreground", "muted", "accent")
    @classmethod
    def valid_hex(cls, value: str) -> str:
        value = str(value).upper()
        if not re.fullmatch(r"#[0-9A-F]{6}", value):
            raise ValueError("颜色必须是六位十六进制值")
        return value


class Typography(DirectorModel):
    display: str = "Bricolage Grotesque"
    body: str = "IBM Plex Serif"
    data: str = "IBM Plex Mono"


class VisualIdentity(DirectorModel):
    name: str = "Editorial Signal"
    stylePrompt: str = "温暖的编辑叙事，电影式空间层次，关键数据使用克制的橙色信号。"
    colors: ColorSystem = Field(default_factory=ColorSystem)
    typography: Typography = Field(default_factory=Typography)
    compositionRules: list[str] = Field(default_factory=lambda: [
        "画面至少包含背景、内容和强调三个层次", "主内容锚定边缘并留出字幕安全区", "同一镜头只有一个主焦点",
    ])
    motionLanguage: list[str] = Field(default_factory=lambda: [
        "镜头运动先快后慢", "重要信息出现后保留阅读停顿", "相关场景使用连续推移，不相关场景使用正式转场",
    ])
    avoid: list[str] = Field(default_factory=lambda: [
        "禁止页面翻页感", "禁止霓虹渐变文字", "禁止无意义循环", "禁止所有元素使用相同入场方式",
    ])


class StoryBeat(DirectorModel):
    id: str
    order: int = Field(ge=1)
    kind: Literal["hook", "setup", "development", "turn", "climax", "resolution", "cta"]
    summary: str
    emotion: str = "专注"
    emphasisWords: list[str] = Field(default_factory=list)
    sceneIds: list[str] = Field(default_factory=list)


class VisualTarget(DirectorModel):
    id: str
    type: TargetType = "body"
    component: ComponentKind = "TextCard"
    role: Literal["primary", "secondary", "context"] = "secondary"
    content: dict[str, Any] = Field(default_factory=dict)
    layoutHint: Literal["hero", "left", "right", "top", "bottom", "center", "data", "full"] = "center"
    weight: float = Field(default=0.6, ge=0, le=1)
    emphasis: Literal["none", "contrast", "glow", "scale", "underline", "dim_background"] = "contrast"
    motionPreset: MotionPreset = "auto"
    motionReason: str = "根据内容类型与信息层级选择动效"
    assetPath: str | None = None

    @field_validator("assetPath")
    @classmethod
    def local_assets_only(cls, value: str | None) -> str | None:
        if value is None:
            return None
        clean = value.replace("\\", "/").strip()
        if clean.startswith(("http://", "https://", "/")) or ".." in clean.split("/"):
            raise ValueError("视觉资源必须是项目目录内的相对路径")
        return clean


class NarrationCue(DirectorModel):
    id: str
    text: str
    startSec: float = Field(ge=0)
    endSec: float = Field(gt=0)
    emphasisWords: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def valid_range(self):
        if self.endSec <= self.startSec:
            raise ValueError("旁白结束时间必须晚于开始时间")
        return self


class CaptionCue(DirectorModel):
    id: str
    text: str
    startSec: float = Field(ge=0)
    endSec: float = Field(gt=0)
    emphasisWords: list[str] = Field(default_factory=list)
    position: Literal["bottom", "lower_middle", "top"] = "bottom"


class CameraMotion(DirectorModel):
    kind: Literal["static", "push", "pull", "pan", "track", "reframe"] = "static"
    intensity: float = Field(default=0.35, ge=0, le=1)
    moveDurationSec: float = Field(default=0.6, ge=0, le=6)
    easing: Literal["sine.inOut", "power2.inOut", "power3.inOut", "expo.out", "none"] = "power3.inOut"


class Shot(DirectorModel):
    id: str
    order: int = Field(ge=1)
    type: ShotType
    startSec: float = Field(ge=0)
    durationSec: float = Field(ge=0.6, le=30)
    framing: Framing = "medium"
    primaryFocusId: str
    focusReason: str = "当前叙事的核心信息"
    audienceIntent: str = "让观众明确记住主焦点"
    semanticTrigger: str = "旁白进入该观点时"
    anticipationSec: float = Field(default=0.35, ge=0.2, le=0.5)
    importance: Literal["context", "supporting", "key", "climax"] = "key"
    targetMotion: Literal["static", "lateral_explore", "rise", "approach", "arc"] = "static"
    camera: CameraMotion = Field(default_factory=CameraMotion)
    emphasis: Literal["none", "contrast", "glow", "scale", "underline", "dim_background"] = "contrast"
    pace: Pace = "measured"
    holdSec: float = Field(default=0.8, ge=0, le=12)
    narrationCueIds: list[str] = Field(default_factory=list)
    transitionToNext: Literal["continuous_move", "focus_shift", "match", "cut"] = "continuous_move"


class SceneTransition(DirectorModel):
    type: TransitionType = "push"
    durationSec: float = Field(default=0.45, ge=0.15, le=1.2)
    direction: Literal["left", "right", "up", "down", "in", "out"] = "left"
    easing: Literal["sine.inOut", "power2.inOut", "power3.inOut", "expo.inOut"] = "power3.inOut"
    reason: str = "相关观点继续推进"
    role: Literal["primary", "accent", "closure"] = "primary"


class HyperFramesSceneSource(DirectorModel):
    """AI-authored scene source. Camera behavior is injected by the trusted runtime."""
    html: str = Field(min_length=20, max_length=120_000)
    css: str = Field(min_length=1, max_length=120_000)
    gsap: str = Field(default="", max_length=80_000)

    @model_validator(mode="after")
    def safe_and_seekable(self):
        source = f"{self.html}\n{self.css}\n{self.gsap}"
        forbidden = {
            r"<script": "HTML 不能内嵌 script",
            r"https?://|//cdn": "不能访问外部资源",
            r"Math\.random|Date\.now|crypto\.getRandomValues": "禁止不可确定代码",
            r"setInterval|requestAnimationFrame|repeat\s*:\s*-1": "禁止无限循环",
            r"\basync\b|\bawait\b|Promise\s*\(|setTimeout": "禁止异步构造时间线",
            r"\.play\s*\(|\.pause\s*\(": "媒体播放由 HyperFrames 控制",
            r"document\.cookie|localStorage|sessionStorage|fetch\s*\(|XMLHttpRequest|WebSocket": "禁止外部访问与持久化副作用",
        }
        for pattern, message in forbidden.items():
            if re.search(pattern, source, re.I): raise ValueError(message)
        if "data-visual-target" not in self.html:
            raise ValueError("AI 场景 HTML 必须声明 data-visual-target")
        return self


class Scene(DirectorModel):
    id: str
    order: int = Field(ge=1)
    title: str
    purpose: str
    visualObjective: str
    startSec: float = Field(ge=0)
    durationSec: float = Field(gt=0)
    targets: list[VisualTarget] = Field(min_length=1)
    narration: list[NarrationCue] = Field(default_factory=list)
    captions: list[CaptionCue] = Field(default_factory=list)
    shots: list[Shot] = Field(min_length=1)
    transitionOut: SceneTransition = Field(default_factory=SceneTransition)
    hyperframes: HyperFramesSceneSource | None = None

    @model_validator(mode="after")
    def references_exist(self):
        ids = {target.id for target in self.targets}
        cue_ids = {cue.id for cue in self.narration}
        for shot in self.shots:
            if shot.primaryFocusId not in ids:
                raise ValueError(f"镜头 {shot.id} 的主焦点不存在")
            if not set(shot.narrationCueIds).issubset(cue_ids):
                raise ValueError(f"镜头 {shot.id} 引用了不存在的旁白")
        if self.hyperframes:
            for target_id in ids:
                if not re.search(rf'data-visual-target=["\']{re.escape(target_id)}["\']', self.hyperframes.html):
                    raise ValueError(f"AI 场景 HTML 缺少视觉目标 {target_id}")
        return self


class MusicPlan(DirectorModel):
    enabled: bool = False
    assetPath: str | None = None
    volume: float = Field(default=0.16, ge=0, le=1)
    duckUnderNarration: bool = True


class CaptionStyle(DirectorModel):
    enabled: bool = True
    font: Literal["identity", "sans-serif", "serif", "monospace"] = "identity"
    color: str = "#FFFFFF"
    size: int = Field(default=38, ge=18, le=72)
    position: Literal["bottom", "center", "top"] = "bottom"
    background: str = "rgba(0,0,0,0.72)"
    dual: bool = False

    @field_validator("color")
    @classmethod
    def valid_color(cls, value: str) -> str:
        value = str(value).strip()
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
            raise ValueError("字幕颜色必须是六位十六进制颜色")
        return value.upper()

    @field_validator("background")
    @classmethod
    def valid_background(cls, value: str) -> str:
        value = str(value).strip()
        if value == "transparent" or re.fullmatch(r"#[0-9a-fA-F]{6,8}", value) or re.fullmatch(r"rgba?\([0-9.,\s]+\)", value):
            return value
        raise ValueError("字幕背景颜色格式无效")


class AudioPlan(DirectorModel):
    voice: str = "mimo_default"
    speed: float = Field(default=0.92, ge=0.5, le=2)
    visualLeadSec: float = Field(default=0.35, ge=0.2, le=0.5)
    narrationGain: float = Field(default=1, ge=0, le=2)
    music: MusicPlan = Field(default_factory=MusicPlan)
    captionStyle: CaptionStyle = Field(default_factory=CaptionStyle)
    watermark: bool = True


class MigrationReport(DirectorModel):
    sourceVersion: int = 1
    strategy: str = "page-to-continuous-scene"
    warnings: list[str] = Field(default_factory=list)


class DirectorDocument(DirectorModel):
    version: Literal[2] = 2
    meta: VideoMeta
    visualIdentity: VisualIdentity = Field(default_factory=VisualIdentity)
    story: list[StoryBeat] = Field(min_length=1)
    scenes: list[Scene] = Field(min_length=1)
    audioPlan: AudioPlan = Field(default_factory=AudioPlan)
    migration: MigrationReport | None = None

    @model_validator(mode="after")
    def unique_ids_and_story_links(self):
        scene_ids = [scene.id for scene in self.scenes]
        if len(scene_ids) != len(set(scene_ids)):
            raise ValueError("场景 id 必须唯一")
        all_ids: list[str] = []
        for scene in self.scenes:
            all_ids.extend([target.id for target in scene.targets])
            all_ids.extend([shot.id for shot in scene.shots])
        if len(all_ids) != len(set(all_ids)):
            raise ValueError("视觉目标和镜头 id 必须全局唯一")
        if not set(item for beat in self.story for item in beat.sceneIds).issubset(set(scene_ids)):
            raise ValueError("故事节拍引用了不存在的场景")
        return self


def _safe_text(value: Any, fallback: str = "") -> str:
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", str(value or fallback)).strip()
    return text[:4000]


def _normalize_v2(data: dict) -> dict:
    """Normalize fallible AI JSON before strict Pydantic validation."""
    out = copy.deepcopy(data)
    out["version"] = 2
    meta = out.setdefault("meta", {}) if isinstance(out.get("meta"), dict) else {}
    aspect = meta.get("aspect") if meta.get("aspect") in ASPECT_DIMENSIONS else "16:9"
    width, height = ASPECT_DIMENSIONS[aspect]
    meta.update({
        "title": _safe_text(meta.get("title"), "未命名视频"),
        "topic": _safe_text(meta.get("topic")), "aspect": aspect,
        "fps": max(1, min(120, int(meta.get("fps") or 30))), "width": width, "height": height,
        "language": _safe_text(meta.get("language"), "zh-CN"),
    })
    out["meta"] = meta
    out.setdefault("visualIdentity", {})
    audio_plan = out.setdefault("audioPlan", {})
    global_visual_lead = max(.2, min(.5, float(audio_plan.get("visualLeadSec") or .35)))
    audio_plan["visualLeadSec"] = round(global_visual_lead, 3)
    scenes = out.get("scenes")
    if not isinstance(scenes, list) or not scenes:
        raise AIError("导演文档格式错误：scenes 为空")

    cursor = 0.0
    used: set[str] = set()
    normalized_scenes: list[dict] = []
    for si, raw_scene in enumerate(scenes, 1):
        scene = raw_scene if isinstance(raw_scene, dict) else {}
        scene_id = _unique_id(_safe_text(scene.get("id"), f"scene-{si}"), used)
        targets = scene.get("targets") if isinstance(scene.get("targets"), list) else []
        if not targets:
            targets = [{"id": f"{scene_id}-hero", "type": "headline", "role": "primary", "content": {"text": scene.get("title") or "关键观点"}, "layoutHint": "hero"}]
        norm_targets: list[dict] = []
        target_ids: list[str] = []
        for ti, raw_target in enumerate(targets, 1):
            target = raw_target if isinstance(raw_target, dict) else {}
            tid = _unique_id(_safe_text(target.get("id"), f"{scene_id}-target-{ti}"), used)
            target_ids.append(tid)
            content = target.get("content") if isinstance(target.get("content"), dict) else {"text": _safe_text(target.get("text"))}
            default_component = {"headline":"BigTitle","body":"TextCard","stat":"StatNumber","chart":"BarChart","image":"ImageDisplay","card":"CardGrid","list":"BulletList","quote":"Quote","background":"FullBleedBg"}.get(target.get("type"), "TextCard")
            motion_preset = target.get("motionPreset") if target.get("motionPreset") in MotionPreset.__args__ else "auto"
            norm_targets.append({**target, "id": tid, "component": target.get("component") or default_component, "content": {str(k): v for k, v in content.items()}, "role": target.get("role") if target.get("role") in {"primary", "secondary", "context"} else ("primary" if ti == 1 else "secondary"), "motionPreset": motion_preset, "motionReason": _safe_text(target.get("motionReason"), "根据内容类型与信息层级选择动效")})

        narration = scene.get("narration") if isinstance(scene.get("narration"), list) else []
        if not narration and scene.get("narrationText"):
            narration = [{"id": f"{scene_id}-n1", "text": scene["narrationText"], "startSec": 0, "endSec": max(2, len(str(scene["narrationText"])) / 4.5)}]
        norm_narration: list[dict] = []
        narration_ids: list[str] = []
        for ni, raw_cue in enumerate(narration, 1):
            cue = raw_cue if isinstance(raw_cue, dict) else {"text": raw_cue}
            cid = _unique_id(_safe_text(cue.get("id"), f"{scene_id}-n{ni}"), used)
            start = max(0.0, float(cue.get("startSec") or 0))
            end = max(start + 0.5, float(cue.get("endSec") or start + max(1.2, len(_safe_text(cue.get("text"))) / 4.5)))
            narration_ids.append(cid)
            norm_narration.append({**cue, "id": cid, "text": _safe_text(cue.get("text")), "startSec": round(start, 3), "endSec": round(end, 3)})

        shots = scene.get("shots") if isinstance(scene.get("shots"), list) else []
        if not shots:
            base = max(3.0, max((cue["endSec"] for cue in norm_narration), default=4.0))
            shots = [{"type": "establishing", "durationSec": min(2.2, base), "framing": "wide", "primaryFocusId": target_ids[0]}, {"type": "focus_hold", "durationSec": max(1.2, base - min(2.2, base)), "framing": "close", "primaryFocusId": target_ids[0]}]
        shot_cursor = 0.0
        norm_shots: list[dict] = []
        supplied_to_normalized = {str((raw or {}).get("id")): tid for raw, tid in zip(targets, target_ids) if isinstance(raw, dict) and raw.get("id")}
        for hi, raw_shot in enumerate(shots, 1):
            shot = raw_shot if isinstance(raw_shot, dict) else {}
            duration = max(0.6, min(30.0, float(shot.get("durationSec") or 2.4)))
            stype = shot.get("type") if shot.get("type") in ShotType.__args__ else ("establishing" if hi == 1 else "focus_hold")
            focus = supplied_to_normalized.get(str(shot.get("primaryFocusId")), str(shot.get("primaryFocusId") or target_ids[min(hi - 1, len(target_ids) - 1)]))
            if focus not in target_ids:
                focus = target_ids[0]
            camera = shot.get("camera") if isinstance(shot.get("camera"), dict) else {}
            default_kind = {"push_in": "push", "pull_out": "pull", "pan": "pan", "follow": "track", "continuous": "reframe"}.get(stype, "static")
            move = max(0.0, min(duration - 0.45, float(camera.get("moveDurationSec") or (0 if default_kind == "static" else min(0.9, duration * 0.4)))))
            supplied_hold = shot.get("holdSec")
            hold = float(supplied_hold) if supplied_hold is not None else max(0.8, duration - move - 0.15)
            sid = _unique_id(_safe_text(shot.get("id"), f"{scene_id}-shot-{hi}"), used)
            target_motion = shot.get("targetMotion") if shot.get("targetMotion") in {"static","lateral_explore","rise","approach","arc"} else ("lateral_explore" if stype == "follow" else "static")
            pace = shot.get("pace") if shot.get("pace") in Pace.__args__ else "measured"
            default_anticipation = max(.2, min(.5, global_visual_lead + {"urgent": -.15, "energetic": -.1, "measured": 0, "calm": .05, "restrained": .1}[pace]))
            anticipation = max(.2, min(.5, float(shot.get("anticipationSec") or default_anticipation)))
            norm_shots.append({**shot, "id": sid, "order": hi, "type": stype, "startSec": round(shot_cursor, 3), "durationSec": round(duration, 3), "primaryFocusId": focus, "focusReason": _safe_text(shot.get("focusReason"), "这是当前旁白承载的关键观点"), "audienceIntent": _safe_text(shot.get("audienceIntent"), "让观众明确看见并记住这一重点"), "semanticTrigger": _safe_text(shot.get("semanticTrigger"), "旁白进入该观点时"), "anticipationSec": round(anticipation, 3), "importance": shot.get("importance") if shot.get("importance") in {"context","supporting","key","climax"} else "key", "targetMotion": target_motion, "holdSec": round(min(duration, hold), 3), "camera": {**camera, "kind": camera.get("kind") or default_kind, "moveDurationSec": round(move, 3)}, "narrationCueIds": [x for x in shot.get("narrationCueIds", []) if x in narration_ids] or narration_ids})
            shot_cursor += duration

        captions = scene.get("captions") if isinstance(scene.get("captions"), list) else []
        if not captions:
            captions = [{"id": f"{scene_id}-c{idx}", "text": cue["text"], "startSec": cue["startSec"], "endSec": min(shot_cursor, cue["endSec"]), "emphasisWords": cue.get("emphasisWords", [])} for idx, cue in enumerate(norm_narration, 1) if cue["text"]]
        transition = scene.get("transitionOut") if isinstance(scene.get("transitionOut"), dict) else {}
        if si == len(scenes):
            transition.setdefault("type", "color_dip")
            transition.setdefault("durationSec", 0.6)
        else:
            transition.setdefault("type", "push")
            transition.setdefault("durationSec", 0.45)
        if transition.get("type") not in TransitionType.__args__:
            transition["type"] = "push"
        transition.setdefault("reason", "相关观点继续推进" if si < len(scenes) else "叙事收束")
        transition.setdefault("role", "closure" if si == len(scenes) else "primary")
        scene_start = max(0.0, cursor)
        normalized_scenes.append({**scene, "id": scene_id, "order": si, "title": _safe_text(scene.get("title"), f"场景 {si}"), "purpose": _safe_text(scene.get("purpose"), "推进叙事"), "visualObjective": _safe_text(scene.get("visualObjective"), "引导观众关注唯一重点"), "startSec": round(scene_start, 3), "durationSec": round(shot_cursor, 3), "targets": norm_targets, "narration": norm_narration, "captions": captions, "shots": norm_shots, "transitionOut": transition})
        cursor = scene_start + shot_cursor - (float(transition.get("durationSec") or 0) if si < len(scenes) else 0)

    out["scenes"] = normalized_scenes
    story = out.get("story") if isinstance(out.get("story"), list) else []
    if not story:
        kinds = ["hook"] + ["development"] * max(0, len(normalized_scenes) - 2) + (["resolution"] if len(normalized_scenes) > 1 else [])
        story = [{"id": f"beat-{i}", "order": i, "kind": kinds[i - 1], "summary": scene["purpose"], "sceneIds": [scene["id"]]} for i, scene in enumerate(normalized_scenes, 1)]
    out["story"] = story
    meta["durationSec"] = round(max(scene["startSec"] + scene["durationSec"] for scene in normalized_scenes), 3)
    return out


def _unique_id(candidate: str, used: set[str]) -> str:
    clean = re.sub(r"[^a-zA-Z0-9_-]+", "-", candidate).strip("-") or "item"
    base, suffix = clean, 2
    while clean in used:
        clean = f"{base}-{suffix}"
        suffix += 1
    used.add(clean)
    return clean


def validate_director_document(data: Any) -> dict:
    if not isinstance(data, dict):
        raise AIError("导演文档格式错误：根节点不是对象")
    if data.get("version") == 1 or ("pages" in data and "scenes" not in data):
        from app.ai.v1_migration import migrate_v1_to_v2
        data = migrate_v1_to_v2(data)
    try:
        return DirectorDocument.model_validate(_normalize_v2(data)).model_dump(mode="json")
    except (ValidationError, TypeError, ValueError) as exc:
        raise AIError(f"DirectorDocument V2 校验失败：{exc}") from exc


def outline(document: dict) -> str:
    doc = validate_director_document(document)
    lines = [f"DirectorDocument V2 · {doc['meta']['durationSec']:.1f}s"]
    for scene in doc["scenes"]:
        lines.append(f"- 场景 id={scene['id']} order={scene['order']} {scene['title']} · {scene['visualObjective']}")
        for shot in scene["shots"]:
            lines.append(f"  · 镜头 id={shot['id']} type={shot['type']} focus={shot['primaryFocusId']} duration={shot['durationSec']}s")
    return "\n".join(lines)
