"""MP4 导出服务：Playwright(Edge) 录制 HTML 视频 + ffmpeg 编码混音。

render_mp4 是生成器，逐段 yield 进度事件，供 SSE 路由透传。
"""

import asyncio
import json
import subprocess
import sys

from playwright.sync_api import sync_playwright

from app.core.config import EXPORT_HEIGHT, EXPORT_FPS, EXPORT_WIDTH, MEDIA_DIR
from app.core.media_util import wav_duration
from app.services import project_service

_EXPORT_RUNTIME = """
<style>
  html,body{margin:0;padding:0;background:#000;overflow:hidden;}
  body{display:flex;align-items:center;justify-content:center;}
  #km-stage{margin:0!important;}
</style>
<script>
window.__KM_EXPORT__ = {pages: __PAGES__, fps: __FPS__};
(function(){
  var conf = window.__KM_EXPORT__;
  var pages = document.querySelectorAll('.km-page');
  var durations = conf.pages.map(function(p){return p.duration;});
  var i = 0;
  function show(n){
    pages.forEach(function(p){p.classList.remove('km-active');});
    var el = pages[n];
    if(el){ el.classList.add('km-active'); void el.offsetWidth; }
  }
  show(0);
  function next(){
    i++;
    if(i >= pages.length){ return; }
    show(i);
    setTimeout(next, (durations[i]||5)*1000);
  }
  setTimeout(next, (durations[0]||5)*1000);
})();
</script>
"""

_SUBTITLE_ALIGN = {"bottom": 2, "center": 5, "top": 8}


def _hex_to_ass(color: str) -> str:
    """#RRGGBB -> &HBBGGRR&"""
    c = color.lstrip("#")
    if len(c) == 6:
        r, g, b = c[0:2], c[2:4], c[4:6]
        return f"&H{b}{g}{r}&"
    return "&HFFFFFF&"


def _build_srt(pages: list[dict], durations: list[float]) -> str:
    lines = []
    t = 0.0
    for i, p in enumerate(pages):
        dur = durations[i]
        start, end = t, t + dur
        t = end
        text = (p.get("narration") or p.get("title") or "").strip()
        if not text:
            continue
        lines.append(str(len(lines) // 2 + 1 if False else i + 1))
        lines.append(f"{_srt_time(start)} --> {_srt_time(end)}")
        lines.append(text)
        lines.append("")
    return "\n".join(lines)


def _srt_time(s: float) -> str:
    ms = int((s - int(s)) * 1000)
    s = int(s)
    h, s = divmod(s, 3600)
    m, s = divmod(s, 60)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def _inject_export_runtime(html: str, durations: list[float]) -> str:
    pages_conf = json.dumps(
        [{"index": i + 1, "duration": d} for i, d in enumerate(durations)]
    )
    script = (
        _EXPORT_RUNTIME.replace("__PAGES__", pages_conf)
        .replace("__FPS__", str(EXPORT_FPS))
    )
    if "</body>" in html.lower():
        idx = html.lower().rfind("</body>")
        return html[:idx] + script + html[idx:]
    return html + script


def _run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True, capture_output=True)


def render_mp4(project_id: str):
    """生成器：yield 进度事件 dict，最终产出 mp4 url。"""
    proj = project_service.get(project_id)
    if not proj:
        yield {"type": "error", "message": "项目不存在"}
        return
    data = project_service.to_dict(proj)
    html = data.get("html") or ""
    if not html:
        yield {"type": "error", "message": "项目无 HTML，请先生成视频"}
        return
    script = data.get("script") or {}
    pages = script.get("pages") or []
    speed = float(data.get("speed") or 1.0)
    sub_style = data.get("subtitle_style") or {}

    media_dir = MEDIA_DIR / project_id
    media_dir.mkdir(parents=True, exist_ok=True)

    # 1. 计算每页时长（优先用 TTS 音频时长）
    durations: list[float] = []
    audio_files: list[str] = []
    for p in pages:
        idx = p.get("index", 1)
        wav_path = media_dir / f"page_{idx}.wav"
        dur = 0.0
        if wav_path.exists():
            dur = wav_duration(wav_path.read_bytes())
            audio_files.append(str(wav_path))
        if dur < 1.0:
            dur = float(p.get("duration") or 5)
        durations.append(max(dur, 1.5))
    total = sum(durations) + 0.8

    yield {"type": "progress", "stage": "prepare", "message": "准备渲染…", "percent": 8}

    # 2. 构造导出 HTML
    export_html = _inject_export_runtime(html, durations)
    html_path = media_dir / "_export.html"
    html_path.write_text(export_html, encoding="utf-8")

    yield {"type": "progress", "stage": "browser", "message": "启动浏览器…", "percent": 18}

    webm_path = None
    try:
        # uvicorn 在 Windows 设了 SelectorEventLoop，不支持子进程；
        # Playwright 需 Proactor 才能启动驱动，这里切回 Proactor。
        if sys.platform == "win32":
            asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="msedge", headless=True)
            ctx = browser.new_context(
                viewport={"width": EXPORT_WIDTH, "height": EXPORT_HEIGHT},
                record_video_dir=str(media_dir),
                record_video_size={"width": EXPORT_WIDTH, "height": EXPORT_HEIGHT},
            )
            page = ctx.new_page()
            page.goto(html_path.as_uri())
            yield {
                "type": "progress",
                "stage": "record",
                "message": f"录制视频（约{total:.0f}秒）…",
                "percent": 30,
            }
            page.wait_for_timeout(int(total * 1000))
            page.close()
            webm_path = ctx.video.path()
            ctx.close()
            browser.close()
    except Exception as e:  # noqa: BLE001
        yield {"type": "error", "message": f"浏览器录制失败：{e}"}
        return

    yield {"type": "progress", "stage": "encode", "message": "编码 MP4…", "percent": 65}

    # 3. 合成 MP4
    out_path = media_dir / "export.mp4"
    if out_path.exists():
        out_path.unlink()

    audio_input_idx = -1
    audio_path = media_dir / "_audio.wav"
    if audio_files:
        # 合并各页音频
        concat_cmd = ["ffmpeg", "-y"]
        for f in audio_files:
            concat_cmd += ["-i", f]
        filter_parts = []
        for i in range(len(audio_files)):
            filter_parts.append(f"[{i}:a]")
        concat_cmd += [
            "-filter_complex",
            "".join(filter_parts) + f"concat=n={len(audio_files)}:v=0:a=1[out]",
            "-map",
            "[out]",
            str(audio_path),
        ]
        try:
            _run(concat_cmd)
            audio_input_idx = 1
        except subprocess.CalledProcessError:
            audio_input_idx = -1

    # 字幕滤镜（可选）
    def build_sub_vf():
        if not (sub_style.get("enabled", True) and pages):
            return None
        srt_path = media_dir / "_subs.srt"
        srt_path.write_text(_build_srt(pages, durations), encoding="utf-8")
        align = _SUBTITLE_ALIGN.get(sub_style.get("position", "bottom"), 2)
        fontsize = int(sub_style.get("size", 28)) * 2
        color = _hex_to_ass(sub_style.get("color", "#FFFFFF"))
        style = (
            f"FontName={sub_style.get('font','sans-serif')},"
            f"FontSize={fontsize},PrimaryColour={color},"
            f"OutlineColour=&H00000000&,BorderStyle=4,"
            f"BackColour=&H80000000&,Outline=1,Shadow=0,"
            f"Alignment={align},MarginV=40"
        )
        srt_escaped = str(srt_path).replace("\\", "/").replace(":", r"\:")
        return f"subtitles='{srt_escaped}':force_style='{style}'"

    sub_vf = build_sub_vf()
    a_speed = abs(speed - 1.0) > 0.01

    def build_cmd(use_subs: bool) -> list[str]:
        c = ["ffmpeg", "-y", "-i", webm_path]
        if audio_input_idx >= 0:
            c += ["-i", str(audio_path)]
        vf = sub_vf if use_subs else None
        if vf and audio_input_idx >= 0:
            fc = [f"[0:v]{vf}[v]"]
            if a_speed:
                fc.append(f"[{audio_input_idx}:a]atempo={_atempo_chain(speed)}[a]")
                c += ["-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]"]
            else:
                c += ["-filter_complex", ";".join(fc), "-map", "[v]", "-map", f"{audio_input_idx}:a"]
        elif vf:
            c += ["-vf", vf, "-map", "0:v"]
        elif audio_input_idx >= 0 and a_speed:
            c += ["-filter_complex", f"[{audio_input_idx}:a]atempo={_atempo_chain(speed)}[a]", "-map", "0:v", "-map", "[a]"]
        elif audio_input_idx >= 0:
            c += ["-map", "0:v", "-map", f"{audio_input_idx}:a"]
        else:
            c += ["-map", "0:v"]
        c += ["-c:v", "libx264", "-preset", "medium", "-pix_fmt", "yuv420p", "-r", str(EXPORT_FPS)]
        if audio_input_idx >= 0:
            c += ["-c:a", "aac", "-b:a", "192k"]
        c += [str(out_path)]
        return c

    ran_ok = False
    last_err = ""
    for attempt in ([True, False] if sub_vf else [False]):
        try:
            _run(build_cmd(attempt))
            ran_ok = True
            break
        except subprocess.CalledProcessError as e:
            last_err = e.stderr.decode("utf-8", "ignore")[:400] if e.stderr else str(e)
            continue
    if not ran_ok:
        yield {"type": "error", "message": f"ffmpeg 编码失败：{last_err}"}
        return

    yield {
        "type": "done",
        "message": "导出完成",
        "percent": 100,
        "url": f"/api/media/{project_id}/export.mp4",
        "filename": f"{data.get('title') or '视频'}.mp4",
    }


def download_html(project_id: str) -> str | None:
    """返回可独立播放的下载用 HTML（注入自动播放运行时）。"""
    proj = project_service.get(project_id)
    if not proj:
        return None
    data = project_service.to_dict(proj)
    html = data.get("html") or ""
    if not html:
        return None
    script = data.get("script") or {}
    pages = script.get("pages") or []
    durations: list[float] = []
    for p in pages:
        idx = p.get("index", 1)
        wav = MEDIA_DIR / project_id / f"page_{idx}.wav"
        dur = wav_duration(wav.read_bytes()) if wav.exists() else float(p.get("duration") or 5)
        durations.append(max(dur, 1.5))
    return _inject_export_runtime(html, durations)


def _atempo_chain(speed: float) -> str:
    """atempo 单次范围 0.5~2.0，超出则链式。"""
    if 0.5 <= speed <= 2.0:
        return f"{speed}"
    parts = []
    s = speed
    while s > 2.0:
        parts.append("2.0")
        s /= 2.0
    while s < 0.5:
        parts.append("0.5")
        s /= 0.5
    parts.append(f"{s}")
    return ",".join(f"atempo={p}" for p in parts)
