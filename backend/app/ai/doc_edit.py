"""Localized natural-language editing for DirectorDocument V2."""

import copy
import json

from app.ai.client import _extract_json, llm_chat_stream
from app.ai.director_schema import validate_director_document
from app.services.hyperframes_effects import catalog_for_prompt

EDIT_SYSTEM = """你是视频导演编辑器。只输出 JSON：{"affectedSceneIds":[],"scenes":[]}。
输入包含完整导演大纲和要修改的场景。只返回发生变化的完整场景，不改变其他场景。
你编辑故事段落、视觉目标、镜头、唯一焦点、节奏、停留和转场。每个返回场景必须同时返回完整 hyperframes.html/css/gsap；HTML/CSS/GSAP 是画面真相，必须按修改后的导演意图重写，HTML 中每个目标都用 data-visual-target=目标id。目标包装层的唯一入场由 motionPreset 负责；gsap 必须保留并可增加有意义的内容内动画，例如橙色强调线、图表增长、数字变化、进度填充和结论标记，但不得再次对目标包装层/整场做 opacity、x、y、scale 入场。内容内动画可有多段，其 GSAP position 必须使用 semanticAt('对应shot-id')，运行时自动提前 0.2-0.5 秒；隐藏初态直接写 CSS，不用 tl.set(...,0)，避免首帧闪现；配音和字幕时间不提前。每场只有一次建立动作：转场与目标建立同阶段完成，主要目标在本地 0.08-0.60 秒内一起可读，总错峰不超过 0.18 秒；禁止转场后再来一轮包装层入场，禁止卡片和数字依次轮流出现。不得生成摄像机坐标，镜头由 Camera Runtime 接管。
理解示例：数字多停一秒=>延长对应shot.durationSec与holdSec并顺延本场后续镜头；先全景再第二张卡=>建立establishing再push_in；不要硬切=>continuous/transition；背景暗=>目标emphasis=dim_background；推近慢=>增加moveDurationSec；更克制=>pace=restrained并降低intensity；转场更有科技感=>从允许目录选择 grid_dissolve/glitch 并填写 reason/role；数字动销=>motionPreset=data_count。
每镜具体说明 focusReason、audienceIntent、semanticTrigger；follow 必须有非 static targetMotion。保持每镜唯一 primaryFocusId、场景镜头时间连续、旁白字幕不越界。"""


def stream(document: dict, instruction: str, *, scene_id: str | None = None, shot_id: str | None = None, page_id: str | None = None, element_id: str | None = None, use_pro: bool = False):
    doc = validate_director_document(document)
    scene_id = scene_id or page_id
    selected = [scene for scene in doc["scenes"] if not scene_id or scene["id"] == scene_id or any(shot["id"] == shot_id for shot in scene["shots"])]
    if not selected: selected = doc["scenes"]
    prompt = f"修改指令：{instruction}\n导演大纲：\n" + "\n".join(f"{s['id']} {s['title']} shots=" + ",".join(f"{x['id']}:{x['type']}->{x['primaryFocusId']}" for x in s["shots"]) for s in doc["scenes"])
    prompt += "\n" + catalog_for_prompt() + "\n待修改场景 JSON：\n" + json.dumps(selected, ensure_ascii=False, indent=2)
    yield from llm_chat_stream([{"role": "system", "content": EDIT_SYSTEM}, {"role": "user", "content": prompt}], use_pro=use_pro, max_tokens=16384, temperature=0.3)


def apply(document: dict, raw: str, *, scene_id: str | None = None, shot_id: str | None = None, page_id: str | None = None, element_id: str | None = None) -> dict:
    current = validate_director_document(document)
    payload = _extract_json(raw)
    scenes = payload.get("scenes") if isinstance(payload, dict) else None
    if not isinstance(scenes, list) or not scenes: raise ValueError("AI 未返回可应用的场景修改")
    replacements = {str(scene.get("id")): scene for scene in scenes if isinstance(scene, dict) and scene.get("id")}
    for sid, scene in replacements.items():
        if not isinstance(scene.get("hyperframes"), dict): raise ValueError(f"AI 未重写场景 {sid} 的 HyperFrames 源码")
    changed = copy.deepcopy(current)
    changed["scenes"] = [replacements.get(scene["id"], scene) for scene in changed["scenes"]]
    return validate_director_document(changed)


def affected_scene_ids(raw: str) -> set[str]:
    data = _extract_json(raw)
    if isinstance(data, dict):
        return {str(item) for item in data.get("affectedSceneIds", [])} | {str(scene.get("id")) for scene in data.get("scenes", []) if isinstance(scene, dict) and scene.get("id")}
    return set()
