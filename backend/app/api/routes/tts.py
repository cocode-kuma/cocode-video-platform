"""TTS 路由：按页生成配音，并发调用，保存 WAV 到 media 目录。"""

from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, HTTPException

from app.ai import tts as tts_ai
from app.core.config import MEDIA_DIR, TTS_VOICES, VOICE_ALIASES
from app.core.media_util import wav_duration
from app.services import project_service

router = APIRouter()


@router.get("/tts/voices")
def voices():
    return TTS_VOICES


@router.post("/tts")
def generate_tts(project_id: str, voice: str = "mimo_default", speed: float = 1.0):
    proj = project_service.get(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="项目不存在")
    data = project_service.to_dict(proj)
    document = data.get("document") or {}
    pages = document.get("pages") or []
    # 兼容旧项目：无 document 时回退到 script
    if not pages:
        script = data.get("script") or {}
        pages = script.get("pages") or []
    if not pages:
        raise HTTPException(status_code=400, detail="文档无页面，无法生成配音")

    # 别名映射到真实 voice id
    real_voice = VOICE_ALIASES.get(voice, voice)

    media_dir = MEDIA_DIR / project_id
    media_dir.mkdir(parents=True, exist_ok=True)

    def synth(i: int, text: str):
        text = (text or "").strip()
        if not text:
            return i, None, 0.0
        wav = tts_ai.generate(text, real_voice)
        path = media_dir / f"page_{i}.wav"
        path.write_bytes(wav)
        return i, f"/api/media/{project_id}/page_{i}.wav", wav_duration(wav)

    results: list[dict] = []
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(synth, p.get("index", i + 1), p.get("narration", "")) for i, p in enumerate(pages)]
        for f in futs:
            idx, url, dur = f.result()
            results.append({"index": idx, "url": url, "duration": round(dur, 2)})

    results.sort(key=lambda r: r["index"])
    project_service.update(project_id, voice=voice, speed=speed, has_tts=True)
    return {"audios": results, "voice": voice, "speed": speed}
