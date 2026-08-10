"""MP4 导出服务（V1.0）：Remotion 服务端渲染 + ffmpeg 合成配音。

流程：
  1. 读取 ProjectDocument，按 TTS 音频时长校准每页时长；
  2. 覆写 meta.width/height 为目标分辨率（免费 720p 带水印 / Pro 1080p 无水印）；
  3. 调用 node render.mjs（@remotion/bundler + @remotion/renderer）渲染无声视频（字幕/水印已烧入）；
  4. ffmpeg 合成配音（concat + atempo 变速）-> export.mp4。

render_mp4 是生成器，逐段 yield 进度事件，供 SSE 路由透传。
"""

import copy
import io
import json
import subprocess
import threading
import zipfile
from pathlib import Path

from app.core.config import MEDIA_DIR
from app.core.media_util import wav_duration
from app.services import project_service
from app.services.asset_service import materialize_external_images

# 工程根 / 前端目录（用于定位 render.mjs 与 Remotion 入口）
_REPO = Path(__file__).resolve().parents[3]
_FRONTEND = _REPO / "frontend"
_RENDER_MJS = _FRONTEND / "render.mjs"
_REMOTION_ENTRY = _FRONTEND / "src" / "remotion" / "index.tsx"

_EXPORT_FPS = 30
_PRO_DIMS = {"16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1920, 1920)}
_FREE_DIMS = {"16:9": (1280, 720), "9:16": (720, 1280), "1:1": (1080, 1080)}
_EXPORT_LOCKS: dict[str, threading.Lock] = {}
_EXPORT_LOCKS_GUARD = threading.Lock()


def _export_dims(aspect: str, plan: str) -> tuple[int, int]:
    table = _PRO_DIMS if plan == "pro" else _FREE_DIMS
    return table.get(aspect, (1280, 720))


def _run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True, capture_output=True)


def _atempo_chain(speed: float) -> str:
    """atempo 单次范围 0.5~2.0，超出则链式。"""
    if 0.5 <= speed <= 2.0:
        return f"{speed}"
    parts: list[str] = []
    s = speed
    while s > 2.0:
        parts.append("2.0")
        s /= 2.0
    while s < 0.5:
        parts.append("0.5")
        s /= 0.5
    parts.append(f"{s}")
    return ",".join(f"atempo={p}" for p in parts)


def _export_lock(project_id: str) -> threading.Lock:
    with _EXPORT_LOCKS_GUARD:
        return _EXPORT_LOCKS.setdefault(project_id, threading.Lock())


def render_mp4(project_id: str):
    """同一项目串行导出；等待中的重复请求会复用首个请求的缓存产物。"""
    lock = _export_lock(project_id)
    if not lock.acquire(blocking=False):
        yield {"type": "progress", "stage": "queued", "message": "已有导出任务，等待复用结果…", "percent": 2}
        lock.acquire()
    try:
        yield from _render_mp4_unlocked(project_id)
    finally:
        lock.release()


def _render_mp4_unlocked(project_id: str):
    """生成器：yield 进度事件 dict，最终产出 mp4 url。"""
    proj = project_service.get(project_id)
    if not proj:
        yield {"type": "error", "message": "项目不存在"}
        return
    data = project_service.to_dict(proj)
    document = data.get("document")
    if not document:
        yield {"type": "error", "message": "项目无文档，请先生成视频"}
        return

    pages = document.get("pages") or []
    speed = float(data.get("speed") or 1.0)
    sub_style = data.get("subtitle_style") or {}
    plan = data.get("plan") or "free"
    aspect = (document.get("meta") or {}).get("aspect", "16:9")

    media_dir = MEDIA_DIR / project_id
    media_dir.mkdir(parents=True, exist_ok=True)
    signature = json.dumps({
        "revision": data.get("revision", 0), "voice": data.get("voice"), "speed": speed,
        "subtitle": sub_style, "plan": plan, "aspect": aspect,
    }, ensure_ascii=False, sort_keys=True)
    manifest_path = media_dir / "export-manifest.json"
    cached_out = media_dir / "export.mp4"
    if cached_out.exists() and manifest_path.exists():
        try:
            if json.loads(manifest_path.read_text(encoding="utf-8")).get("signature") == signature:
                yield {"type": "done", "message": "已复用最新导出", "percent": 100, "url": f"/api/media/{project_id}/export.mp4", "filename": f"{data.get('title') or '视频'}.mp4"}
                return
        except (OSError, json.JSONDecodeError):
            pass

    # 1. 计算每页时长（优先 TTS 音频时长；变速时同步缩短以保持音画同步）
    audio_files: list[str] = []
    durations: list[float] = []
    for p in pages:
        idx = p.get("index", 1)
        wav = media_dir / f"page_{idx}.wav"
        if wav.exists():
            dur = wav_duration(wav.read_bytes())
            audio_files.append(str(wav))
            eff = max(dur / speed, 1.0)
        else:
            eff = max(float(p.get("durationSec") or 5), 1.5)
        durations.append(eff)

    # 2. 构造 inputProps：覆写分辨率/帧率/每页时长
    doc = materialize_external_images(document, project_id)
    w, h = _export_dims(aspect, plan)
    doc.setdefault("meta", {})
    doc["meta"]["width"] = w
    doc["meta"]["height"] = h
    doc["meta"]["fps"] = _EXPORT_FPS
    for p, d in zip(doc["pages"], durations):
        p["durationSec"] = round(d, 3)

    watermark = plan != "pro"
    input_props = {"document": doc, "subtitleStyle": sub_style, "watermark": watermark}
    ip_path = media_dir / "_inputprops.json"
    ip_path.write_text(json.dumps(input_props, ensure_ascii=False), encoding="utf-8")

    yield {"type": "progress", "stage": "prepare", "message": "准备渲染…", "percent": 6}

    # 3. 调用 node render.mjs 渲染无声视频
    video_path = media_dir / "_video.mp4"
    if video_path.exists():
        video_path.unlink()

    if not _RENDER_MJS.exists():
        yield {"type": "error", "message": "render.mjs 不存在，请检查前端工程"}
        return

    cmd = [
        "node", str(_RENDER_MJS),
        f"--input={ip_path}",
        f"--out={video_path}",
        f"--entry={_REMOTION_ENTRY}",
    ]
    yield {"type": "progress", "stage": "render", "message": "启动 Remotion 渲染…", "percent": 10}

    proc = subprocess.Popen(
        cmd, cwd=str(_FRONTEND), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8",
    )
    assert proc.stdout is not None
    for line in proc.stdout:
        line = line.strip()
        if not line:
            continue
        try:
            ev = json.loads(line)
        except json.JSONDecodeError:
            continue
        if ev.get("stage") == "error":
            yield {"type": "error", "message": f"渲染失败：{ev.get('message', '')}"}
            proc.kill()
            return
        prog = float(ev.get("progress", 0))
        yield {
            "type": "progress",
            "stage": ev.get("stage", "render"),
            "message": ev.get("message", "渲染中…"),
            "percent": max(10, min(88, int(prog * 100))),
        }
    stderr = proc.stderr.read() if proc.stderr else ""
    rc = proc.wait()
    if rc != 0 or not video_path.exists():
        tail = (stderr or "")[-600:]
        yield {"type": "error", "message": f"Remotion 渲染失败（exit {rc}）：{tail}"}
        return

    yield {"type": "progress", "stage": "encode", "message": "合成配音…", "percent": 92}

    # 4. ffmpeg 合成配音
    out_path = media_dir / "export.mp4"
    if out_path.exists():
        out_path.unlink()

    audio_path = media_dir / "_audio.wav"
    has_audio = False
    if audio_files:
        concat = ["ffmpeg", "-y"]
        for f in audio_files:
            concat += ["-i", f]
        parts = [f"[{i}:a]" for i in range(len(audio_files))]
        concat += ["-filter_complex", "".join(parts) + f"concat=n={len(audio_files)}:v=0:a=1[out]", "-map", "[out]", str(audio_path)]
        try:
            _run(concat)
            has_audio = True
        except subprocess.CalledProcessError:
            has_audio = False

    a_speed = abs(speed - 1.0) > 0.01
    mux = ["ffmpeg", "-y", "-i", str(video_path)]
    if has_audio:
        mux += ["-i", str(audio_path)]
        if a_speed:
            mux += ["-filter_complex", f"[1:a]atempo={_atempo_chain(speed)}[a]", "-map", "0:v", "-map", "[a]"]
        else:
            mux += ["-map", "0:v", "-map", "1:a"]
    else:
        mux += ["-map", "0:v"]
    mux += ["-c:v", "copy"]
    if has_audio:
        mux += ["-c:a", "aac", "-b:a", "192k"]
    mux += [str(out_path)]

    try:
        _run(mux)
    except subprocess.CalledProcessError as e:
        tail = (e.stderr or b"").decode("utf-8", "ignore")[-400:] if e.stderr else str(e)
        yield {"type": "error", "message": f"ffmpeg 合成失败：{tail}"}
        return

    manifest_path.write_text(json.dumps({"signature": signature}, ensure_ascii=False), encoding="utf-8")

    yield {
        "type": "done",
        "message": "导出完成",
        "percent": 100,
        "url": f"/api/media/{project_id}/export.mp4",
        "filename": f"{data.get('title') or '视频'}.mp4",
    }


def _readme(document: dict) -> str:
    return (
        "# 酷码视频工作室 · Remotion 源码工程\n\n"
        "本压缩包包含可独立渲染的 Remotion 工程，附带当前视频的 ProjectDocument 数据。\n\n"
        "## 使用\n"
        "1. `npm install`（依赖：remotion @remotion/bundler @remotion/renderer react react-dom）\n"
        "2. 渲染当前视频：`node render.mjs --input=inputprops.json --out=out.mp4 --entry=src/remotion/index.tsx`\n"
        "3. 自定义：编辑 `inputprops.json` 中的 document，或修改 `src/remotion/` 下组件后重新渲染。\n\n"
        "## 结构\n"
        "- `src/remotion/` 组件库与合成（VideoComposition + 17 组件）\n"
        "- `render.mjs` 服务端渲染脚本\n"
        "- `inputprops.json` 当前视频数据（document + subtitleStyle + watermark）\n"
    )


def download_source(project_id: str) -> bytes | None:
    """打包可独立渲染的 Remotion 源码工程（含当前视频数据）为 zip 字节。"""
    proj = project_service.get(project_id)
    if not proj:
        return None
    data = project_service.to_dict(proj)
    document = data.get("document")
    if not document:
        return None

    sub_style = data.get("subtitle_style") or {}
    plan = data.get("plan") or "free"
    input_props = {"document": document, "subtitleStyle": sub_style, "watermark": plan != "pro"}

    src_root = _FRONTEND / "src" / "remotion"
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        # remotion 源码（保持 src/remotion 结构）
        for f in src_root.rglob("*"):
            if f.is_file() and "__pycache__" not in f.parts:
                arc = f.relative_to(_FRONTEND).as_posix()
                zf.write(f, arc)
        # 渲染脚本与配置
        if _RENDER_MJS.exists():
            zf.write(_RENDER_MJS, "render.mjs")
        cfg = _FRONTEND / "remotion.config.ts"
        if cfg.exists():
            zf.write(cfg, "remotion.config.ts")
        # 当前视频数据
        zf.writestr("inputprops.json", json.dumps(input_props, ensure_ascii=False, indent=2))
        zf.writestr("README.md", _readme(document))
    return buf.getvalue()
