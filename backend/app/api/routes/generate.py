"""生成与修改路由：脚本 / HTML / 编辑 / 剪辑，全部 SSE 流式。

生成在独立守护线程中执行：客户端断开（如刷新）后线程继续跑完并落库，
刷新后的客户端通过轮询项目 status 即可拿到结果，不会重复生成。
"""

import json
import queue
import threading

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.ai import html_edit, html_gen, script_gen
from app.schemas.project import EditRequest, HtmlRequest, ScriptRequest
from app.services import project_service

router = APIRouter()


def _sse(obj: dict) -> str:
    return f"data: {json.dumps(obj, ensure_ascii=False)}\n\n"


_STREAM_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


def _put(q: queue.Queue, item) -> None:
    """非阻塞入队：客户端断开后队列满则丢弃，保证 worker 不被阻塞、结果仍会落库。"""
    try:
        q.put_nowait(item)
    except queue.Full:
        pass


def _stream_response(pid: str | None, worker):
    """启动守护线程跑 worker(q)，SSE 先发 started(pid) 再转发 delta/done/error。"""
    q: queue.Queue = queue.Queue(maxsize=512)
    threading.Thread(target=worker, args=(q,), daemon=True).start()

    def event_stream():
        if pid:
            yield _sse({"type": "started", "project_id": pid})
        while True:
            try:
                tag, payload = q.get(timeout=600)
            except queue.Empty:
                yield _sse({"type": "error", "message": "生成超时"})
                return
            if tag == "delta":
                yield _sse({"type": "delta", "content": payload})
            elif tag == "done":
                yield _sse(payload)
                return
            elif tag == "error":
                yield _sse({"type": "error", "message": payload})
                return

    return StreamingResponse(
        event_stream(), media_type="text/event-stream", headers=_STREAM_HEADERS
    )


@router.post("/script")
def gen_script(req: ScriptRequest):
    """流式生成/修订脚本。无 project_id 则新建项目，首事件返回 started(pid)。"""

    proj = project_service.get(req.project_id) if req.project_id else None
    if proj:
        pid = proj.id
        prev_script = project_service.to_dict(proj).get("script") or None
    else:
        pid = project_service.create(topic=req.topic, theme=req.theme).id
        prev_script = None
    project_service.set_status(pid, "generating_script")

    def worker(q):
        try:
            buf: list[str] = []
            for delta in script_gen.stream(
                req.topic, req.feedback, prev_script, use_pro=req.use_pro
            ):
                buf.append(delta)
                _put(q, ("delta", delta))
            script = script_gen.parse("".join(buf))
            project_service.save_script(pid, script)
            project_service.set_status(pid, "idle")
            _put(q, ("done", {"type": "done", "project_id": pid, "script": script}))
        except Exception as e:  # noqa: BLE001
            project_service.set_status(pid, "error")
            _put(q, ("error", str(e)))

    return _stream_response(pid, worker)


@router.post("/html")
def gen_html(req: HtmlRequest):
    """流式生成 HTML 视频。"""

    pid = req.project_id
    if pid:
        project_service.set_status(pid, "generating_html")

    def worker(q):
        try:
            buf: list[str] = []
            for delta in html_gen.stream(req.script, req.theme, use_pro=req.use_pro):
                buf.append(delta)
                _put(q, ("delta", delta))
            html = html_gen.clean("".join(buf))
            if pid:
                project_service.save_html(pid, html)
                project_service.set_status(pid, "idle")
            _put(q, ("done", {"type": "done", "project_id": pid, "html": html}))
        except Exception as e:  # noqa: BLE001
            if pid:
                project_service.set_status(pid, "error")
            _put(q, ("error", str(e)))

    return _stream_response(pid, worker)


@router.post("/edit")
def gen_edit(req: EditRequest):
    """流式修改 HTML（点选修改 / 对话修改 / 剪辑指令）。"""

    pid = req.project_id
    if pid:
        project_service.set_status(pid, "generating_edit")

    def worker(q):
        try:
            buf: list[str] = []
            for delta in html_edit.stream(
                req.html,
                req.instruction,
                req.selector,
                req.element_html,
                use_pro=req.use_pro,
            ):
                buf.append(delta)
                _put(q, ("delta", delta))
            html = html_edit.clean("".join(buf))
            if pid:
                project_service.save_html(pid, html)
                project_service.set_status(pid, "idle")
            _put(q, ("done", {"type": "done", "project_id": pid, "html": html}))
        except Exception as e:  # noqa: BLE001
            if pid:
                project_service.set_status(pid, "error")
            _put(q, ("error", str(e)))

    return _stream_response(pid, worker)


@router.post("/projects/{project_id}/page-action")
def page_action(project_id: str, body: dict):
    """直接操作页面结构（删页/调序/复制），即时返回，不走 AI。"""
    action = body.get("action")
    index = int(body.get("index", 0))
    target = body.get("target")
    proj = project_service.apply_page_action(project_id, action, index, target)
    if not proj:
        return {"ok": False, "message": "操作失败：项目或页面不存在"}
    return {
        "ok": True,
        "project": project_service.to_dict(proj),
    }
