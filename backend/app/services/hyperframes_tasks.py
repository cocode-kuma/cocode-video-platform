"""Safe preview, quality-gate and render task lifecycle for HyperFrames."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from app.core.config import MEDIA_DIR
from app.services.hyperframes_compiler import HYPERFRAMES_VERSION, audio_timing_issues, project_dir, quality_analysis

MAX_RENDER_CONCURRENCY = max(1, min(4, int(os.getenv("HYPERFRAMES_RENDER_CONCURRENCY", "2"))))
COMMAND_TIMEOUT = max(30, int(os.getenv("HYPERFRAMES_COMMAND_TIMEOUT", "900")))
_EXECUTOR = ThreadPoolExecutor(max_workers=MAX_RENDER_CONCURRENCY, thread_name_prefix="hyperframes")
_LOCK = threading.RLock()
_TASKS: dict[str, "Task"] = {}
_PROCESSES: dict[str, subprocess.Popen] = {}


@dataclass
class Task:
    id: str
    projectId: str
    kind: str
    quality: str
    status: str = "queued"
    stage: str = "queued"
    progress: int = 0
    message: str = "已进入队列"
    createdAt: float = field(default_factory=time.time)
    updatedAt: float = field(default_factory=time.time)
    outputUrl: str | None = None
    outputPath: str | None = None
    error: str | None = None
    cancelled: bool = False
    checks: dict[str, Any] | None = None
    fileInfo: dict[str, Any] | None = None


def create_render(project_id: str, quality: str = "standard", *, run_checks: bool = True) -> dict:
    if quality not in {"draft", "standard", "high"}:
        raise ValueError("quality 必须是 draft、standard 或 high")
    if not (project_dir(project_id) / "index.html").exists():
        raise ValueError("HyperFrames 工程尚未编译")
    task = Task(id=str(uuid.uuid4()), projectId=project_id, kind="render", quality=quality)
    with _LOCK:
        _TASKS[task.id] = task
        _persist(task)
    _EXECUTOR.submit(_run_render, task.id, run_checks)
    return task_dict(task.id)


def run_quality_gate(project_id: str, document: dict, *, draft_render: bool = False) -> dict:
    root = project_dir(project_id)
    if not (root / "index.html").exists():
        raise ValueError("HyperFrames 工程尚未编译")
    semantic = quality_analysis(document)
    audio_issues = audio_timing_issues(project_id, document)
    if audio_issues:
        semantic["issues"].extend(audio_issues)
        semantic["passed"] = False
        semantic["summary"]["errors"] += len(audio_issues)
    stages: dict[str, Any] = {"semantic": semantic}
    commands = [
        ("lint", ["npx", "--yes", f"hyperframes@{HYPERFRAMES_VERSION}", "lint", "--json"]),
        ("validate", ["npx", "--yes", f"hyperframes@{HYPERFRAMES_VERSION}", "validate", "--json"]),
        ("inspect", ["npx", "--yes", f"hyperframes@{HYPERFRAMES_VERSION}", "inspect", "--json", "--samples", "13"]),
    ]
    for stage, command in commands:
        result = _run_command(command, root, timeout=min(COMMAND_TIMEOUT, 240), stage=stage)
        stages[stage] = result
    anim_script = Path.home() / ".codex" / "plugins" / "cache" / "openai-curated-remote" / "hyperframes" / "0.1.2" / "skills" / "hyperframes" / "scripts" / "animation-map.mjs"
    if anim_script.exists():
        anim_out = root / ".hyperframes" / "anim-map"
        anim_out.mkdir(parents=True, exist_ok=True)
        external = _run_command(["node", str(anim_script), str(root), "--out", str(anim_out)], root, timeout=180, stage="animation")
        fallback = _static_animation_scan(root)
        stages["animation"] = {**fallback, "externalAnalyzer": external}
    else:
        stages["animation"] = _static_animation_scan(root)
    if draft_render:
        output = root / "renders" / "quality-draft.mp4"
        stages["draftRender"] = _run_command(["npx", "--yes", f"hyperframes@{HYPERFRAMES_VERSION}", "render", "--quality", "draft", "--workers", "1", "--strict", "--output", str(output)], root, timeout=COMMAND_TIMEOUT, stage="draft_render")
    passed = semantic["passed"] and all(item.get("ok", False) for key, item in stages.items() if key != "semantic")
    report = {"passed": passed, "generatedAt": time.time(), "stages": stages}
    _safe_write(root / "logs" / "quality-report.json", json.dumps(report, ensure_ascii=False, indent=2))
    return report


def start_preview(project_id: str, port: int | None = None) -> dict:
    root = project_dir(project_id)
    port = port or (31000 + int(uuid.UUID(project_id).int % 2000) if _is_uuid(project_id) else 31002)
    result = _run_command(["npx", "--yes", f"hyperframes@{HYPERFRAMES_VERSION}", "preview", "--background", "--no-open", "--port", str(port)], root, timeout=60, stage="preview")
    return {"ok": result["ok"], "port": port, "studioUrl": f"http://localhost:{port}/#project/{root.name}", "embedUrl": f"/api/hyperframes/{project_id}/hyperframes/index.html", "details": result}


def stop_preview(project_id: str) -> dict:
    root = project_dir(project_id)
    return _run_command(["npx", "--yes", f"hyperframes@{HYPERFRAMES_VERSION}", "preview", "--stop"], root, timeout=30, stage="preview_stop")


def task_dict(task_id: str) -> dict:
    with _LOCK:
        task = _TASKS.get(task_id) or _load_task(task_id)
        if not task:
            raise KeyError(task_id)
        return asdict(task)


def list_tasks(project_id: str) -> list[dict]:
    task_dir = MEDIA_DIR / project_id / "hyperframes" / "tasks"
    result = []
    if task_dir.exists():
        for path in sorted(task_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
            try: result.append(json.loads(path.read_text(encoding="utf-8")))
            except (json.JSONDecodeError, OSError): pass
    return result[:50]


def cancel(task_id: str) -> dict:
    with _LOCK:
        task = _TASKS.get(task_id) or _load_task(task_id)
        if not task: raise KeyError(task_id)
        task.cancelled = True
        task.status = "cancelled"
        task.stage = "cancelled"
        task.message = "渲染已取消"
        task.updatedAt = time.time()
        process = _PROCESSES.get(task_id)
        if process and process.poll() is None:
            _terminate_tree(process)
        _TASKS[task_id] = task
        _persist(task)
        return asdict(task)


def recover_interrupted() -> None:
    for task_file in MEDIA_DIR.glob("*/hyperframes/tasks/*.json"):
        try:
            data = json.loads(task_file.read_text(encoding="utf-8"))
            if data.get("status") in {"queued", "running"}:
                data.update({"status": "failed", "stage": "recovery", "error": "服务重启导致任务中断，请重试", "message": "任务已安全终止", "updatedAt": time.time()})
                _safe_write(task_file, json.dumps(data, ensure_ascii=False, indent=2))
        except (OSError, json.JSONDecodeError):
            continue


def _run_render(task_id: str, run_checks: bool) -> None:
    try:
        _set(task_id, status="running", stage="quality", progress=3, message="执行质量门禁")
        task = _TASKS[task_id]
        root = project_dir(task.projectId)
        expected_hash = json.loads((root / "project.json").read_text(encoding="utf-8"))["compilationHash"]
        doc = json.loads((root / "director.json").read_text(encoding="utf-8"))
        if run_checks:
            checks = run_quality_gate(task.projectId, doc, draft_render=False)
            _set(task_id, checks=checks)
            if not checks["passed"]:
                raise RuntimeError("质量门禁未通过，已阻止最终渲染")
        if _TASKS[task_id].cancelled: return
        _set(task_id, stage="render", progress=18, message=f"HyperFrames {task.quality} 渲染中")
        output = root / "renders" / f"{task.quality}-{task.id[:8]}.mp4"
        command = ["npx", "--yes", f"hyperframes@{HYPERFRAMES_VERSION}", "render", "--quality", task.quality, "--workers", "1" if task.quality == "draft" else "auto", "--strict", "--output", str(output)]
        result = _run_command(command, root, timeout=COMMAND_TIMEOUT, stage="render", task_id=task_id)
        if _TASKS[task_id].cancelled: return
        if not result["ok"]: raise RuntimeError(result["tail"] or "HyperFrames 渲染失败")
        if not output.exists() or output.stat().st_size < 1024: raise RuntimeError("渲染输出不存在或为空")
        actual_hash = json.loads((root / "project.json").read_text(encoding="utf-8"))["compilationHash"]
        if actual_hash != expected_hash: raise RuntimeError("预览工程在渲染期间发生变化，请重新渲染")
        info = {"filename": output.name, "bytes": output.stat().st_size, "quality": task.quality, "format": "mp4", "createdAt": output.stat().st_mtime, "compilationHash": actual_hash}
        _set(task_id, status="succeeded", stage="done", progress=100, message="渲染完成", outputPath=str(output), outputUrl=f"/api/media/{task.projectId}/hyperframes/renders/{output.name}", fileInfo=info)
    except Exception as exc:  # noqa: BLE001
        if not _TASKS.get(task_id) or _TASKS[task_id].cancelled: return
        _set(task_id, status="failed", stage=_TASKS[task_id].stage, message="渲染失败", error=str(exc))


def _run_command(command: list[str], cwd: Path, *, timeout: int, stage: str, task_id: str | None = None) -> dict:
    cwd = cwd.resolve()
    if MEDIA_DIR.resolve() not in cwd.parents:
        raise ValueError("命令工作目录越界")
    allowed = {"npx", "node"}
    if Path(command[0]).name.lower().replace(".cmd", "") not in allowed:
        raise ValueError("不允许的命令")
    executable = shutil.which(command[0]) or (shutil.which(command[0] + ".cmd") if os.name == "nt" else None)
    if not executable: raise RuntimeError(f"缺少服务端运行时：{command[0]}")
    command = [executable, *command[1:]]
    env = os.environ.copy()
    env.update({"NO_COLOR": "1", "HYPERFRAMES_TELEMETRY_DISABLED": "1"})
    if os.name == "nt" and not env.get("HYPERFRAMES_BROWSER_PATH"):
        edge = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
        if edge.exists(): env["HYPERFRAMES_BROWSER_PATH"] = str(edge)
    env.setdefault("PRODUCER_BROWSER_GPU_MODE", "software")
    log_dir = cwd / "logs"; log_dir.mkdir(exist_ok=True)
    log_path = log_dir / f"{stage}-{int(time.time())}.log"
    started = time.time()
    process = subprocess.Popen(command, cwd=str(cwd), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", env=env, shell=False, creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
    if task_id:
        with _LOCK: _PROCESSES[task_id] = process
    lines: list[str] = []
    try:
        while process.poll() is None:
            if task_id and _TASKS[task_id].cancelled:
                _terminate_tree(process); break
            line = process.stdout.readline() if process.stdout else ""
            if line:
                lines.append(line.rstrip())
                if task_id:
                    match = re.search(r"(\d{1,3})%", line)
                    if match: _set(task_id, progress=max(18, min(96, int(match.group(1)))), message=line.strip()[:200])
            if time.time() - started > timeout:
                _terminate_tree(process)
                raise TimeoutError(f"{stage} 超过 {timeout} 秒")
            if not line: time.sleep(0.05)
        if process.stdout:
            lines.extend(part.rstrip() for part in process.stdout.read().splitlines())
    finally:
        if task_id:
            with _LOCK: _PROCESSES.pop(task_id, None)
    output = "\n".join(lines)
    _safe_write(log_path, output)
    parsed = _parse_json_output(output)
    return {"ok": process.returncode == 0, "exitCode": process.returncode, "durationSec": round(time.time() - started, 2), "log": str(log_path), "tail": "\n".join(lines[-40:]), "data": parsed}


def _static_animation_scan(root: Path) -> dict:
    text = "\n".join(path.read_text(encoding="utf-8") for path in [root / "index.html", *sorted((root / "compositions").glob("*.html"))])
    problems = []
    for pattern, code in [(r"Math\.random|Date\.now", "nondeterministic"), (r"repeat\s*:\s*-1", "infinite_loop"), (r"setTimeout|Promise|async\s", "async_timeline"), (r"\.play\(\)|\.pause\(\)", "manual_media")]:
        if re.search(pattern, text): problems.append(code)
    registered = text.count("window.__timelines[")
    timelines = text.count("gsap.timeline({paused:true})") + text.count("gsap.timeline({ paused: true })")
    if registered < timelines: problems.append("timeline_unregistered")
    return {"ok": not problems, "issues": problems, "registered": registered, "timelines": timelines}


def _parse_json_output(output: str) -> Any:
    for candidate in (output.strip(), output[output.find("{"):] if "{" in output else ""):
        try: return json.loads(candidate)
        except (json.JSONDecodeError, TypeError): continue
    return None


def _set(task_id: str, **values) -> None:
    with _LOCK:
        task = _TASKS[task_id]
        for key, value in values.items(): setattr(task, key, value)
        task.updatedAt = time.time(); _persist(task)


def _persist(task: Task) -> None:
    path = project_dir(task.projectId) / "tasks" / f"{task.id}.json"
    path.parent.mkdir(exist_ok=True)
    _safe_write(path, json.dumps(asdict(task), ensure_ascii=False, indent=2))


def _load_task(task_id: str) -> Task | None:
    for path in MEDIA_DIR.glob(f"*/hyperframes/tasks/{task_id}.json"):
        try: return Task(**json.loads(path.read_text(encoding="utf-8")))
        except (OSError, json.JSONDecodeError, TypeError): return None
    return None


def _safe_write(path: Path, content: str) -> None:
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(content, encoding="utf-8", newline="\n")
    temp.replace(path)


def _terminate_tree(process: subprocess.Popen) -> None:
    if process.poll() is not None: return
    if os.name == "nt":
        subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)
    else:
        process.terminate()
    try: process.wait(timeout=5)
    except subprocess.TimeoutExpired: process.kill()


def _is_uuid(value: str) -> bool:
    try: uuid.UUID(value); return True
    except ValueError: return False
