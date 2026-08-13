"""TTS 路由：按场景生成配音，并用真实音频时长回写导演时间线。"""

import copy
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, Depends, HTTPException

from app.ai import tts as tts_ai
from app.core.config import MEDIA_DIR, TTS_VOICES, VOICE_ALIASES
from app.core.media_util import retime_wav, wav_duration
from app.services import project_service
from app.api.routes.auth import current_user
from app.models.user import User

router = APIRouter()


@router.get("/tts/voices")
def voices(user: User = Depends(current_user)):
    return TTS_VOICES


@router.post("/tts")
def generate_tts(project_id: str, voice: str = "mimo_default", speed: float = 0.92, user: User = Depends(current_user)):
    proj = project_service.get(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403, detail="无权访问该项目")
    data = project_service.to_dict(proj)
    document = data.get("document") or {}
    speed = max(0.5, min(2.0, float(speed or 0.92)))
    scenes = document.get("scenes") or []
    if not scenes:
        raise HTTPException(status_code=400, detail="导演文档无场景，无法生成配音")

    # 别名映射到真实 voice id
    real_voice = VOICE_ALIASES.get(voice, voice)

    media_dir = MEDIA_DIR / project_id
    media_dir.mkdir(parents=True, exist_ok=True)

    def synth(i: int, scene_id: str, text: str):
        text = (text or "").strip()
        if not text:
            return i, None, 0.0
        wav = retime_wav(tts_ai.generate(text, real_voice), speed)
        path = media_dir / f"narration-{scene_id}.wav"
        path.write_bytes(wav)
        return i, f"/api/media/{project_id}/narration-{scene_id}.wav", wav_duration(wav)

    results: list[dict] = []
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(synth, i + 1, scene.get("id", f"scene-{i+1}"), " ".join(cue.get("text", "") for cue in scene.get("narration", []))) for i, scene in enumerate(scenes)]
        for f in futs:
            idx, url, dur = f.result()
            results.append({"index": idx, "url": url, "duration": round(dur, 2)})

    results.sort(key=lambda r: r["index"])
    document = align_document_to_audio(document, {scene["id"]: results[i]["duration"] for i, scene in enumerate(scenes)})
    document.setdefault("audioPlan", {})["voice"] = voice
    document["audioPlan"]["speed"] = speed
    project_service.update(project_id, voice=voice, speed=speed, has_tts=True, document=document)
    from app.services.hyperframes_compiler import compile_project
    compile_project(project_id, document, affected_scene_ids={scene.get("id") for scene in scenes})
    return {"audios": results, "voice": voice, "speed": speed}


def align_document_to_audio(document: dict, durations: dict[str, float]) -> dict:
    """Make scene/cue timing fit generated speech instead of truncating audio."""
    changed = copy.deepcopy(document)
    for scene in changed.get("scenes", []):
        audio_duration = max(0.0, float(durations.get(scene.get("id"), 0) or 0))
        if not audio_duration:
            continue
        narration = [cue for cue in scene.get("narration", []) if cue.get("text")]
        cue_start = min((float(cue.get("startSec") or 0) for cue in narration), default=0.2)
        required = cue_start + audio_duration + 0.3
        current = sum(float(shot.get("durationSec") or 0) for shot in scene.get("shots", []))
        if required > current and scene.get("shots"):
            delta = required - current
            last = scene["shots"][-1]
            last["durationSec"] = round(float(last.get("durationSec") or 0.6) + delta, 3)
            last["holdSec"] = round(float(last.get("holdSec") or 0.8) + delta, 3)
        for cues in (narration, [cue for cue in scene.get("captions", []) if cue.get("text")]):
            total_chars = sum(max(1, len(str(cue.get("text") or ""))) for cue in cues)
            cursor = cue_start
            for cue in cues:
                share = audio_duration * max(1, len(str(cue.get("text") or ""))) / max(1, total_chars)
                cue["startSec"] = round(cursor, 3)
                cue["endSec"] = round(cursor + share, 3)
                cursor += share
    from app.ai.director_schema import validate_director_document
    return validate_director_document(changed)
