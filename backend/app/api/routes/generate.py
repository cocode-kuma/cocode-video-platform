"""生成与修改路由：脚本 / HTML / 编辑 / 剪辑，全部 SSE 流式。"""

import json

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


@router.post("/script")
def gen_script(req: ScriptRequest):
    """流式生成/修订脚本。无 project_id 则新建项目。"""

    def event_stream():
        # 确定项目与上一版脚本
        prev_script = None
        if req.project_id:
            proj = project_service.get(req.project_id)
            if proj:
                prev_script = project_service.to_dict(proj).get("script") or None
                pid = req.project_id
            else:
                pid = project_service.create(topic=req.topic, theme=req.theme).id
        else:
            pid = project_service.create(topic=req.topic, theme=req.theme).id

        buf: list[str] = []
        try:
            for delta in script_gen.stream(
                req.topic, req.feedback, prev_script, use_pro=req.use_pro
            ):
                buf.append(delta)
                yield _sse({"type": "delta", "content": delta})
            script = script_gen.parse("".join(buf))
            project_service.save_script(pid, script)
            yield _sse(
                {"type": "done", "project_id": pid, "script": script}
            )
        except Exception as e:  # noqa: BLE001
            yield _sse({"type": "error", "message": str(e)})

    return StreamingResponse(
        event_stream(), media_type="text/event-stream", headers=_STREAM_HEADERS
    )


@router.post("/html")
def gen_html(req: HtmlRequest):
    """流式生成 HTML 视频。"""

    def event_stream():
        buf: list[str] = []
        try:
            for delta in html_gen.stream(req.script, req.theme, use_pro=req.use_pro):
                buf.append(delta)
                yield _sse({"type": "delta", "content": delta})
            html = html_gen.clean("".join(buf))
            pid = req.project_id
            if pid:
                project_service.save_html(pid, html)
            yield _sse({"type": "done", "project_id": pid, "html": html})
        except Exception as e:  # noqa: BLE001
            yield _sse({"type": "error", "message": str(e)})

    return StreamingResponse(
        event_stream(), media_type="text/event-stream", headers=_STREAM_HEADERS
    )


@router.post("/edit")
def gen_edit(req: EditRequest):
    """流式修改 HTML（点选修改 / 对话修改 / 剪辑指令）。"""

    def event_stream():
        buf: list[str] = []
        try:
            for delta in html_edit.stream(
                req.html,
                req.instruction,
                req.selector,
                req.element_html,
                use_pro=req.use_pro,
            ):
                buf.append(delta)
                yield _sse({"type": "delta", "content": delta})
            html = html_edit.clean("".join(buf))
            pid = req.project_id
            if pid:
                project_service.save_html(pid, html)
            yield _sse({"type": "done", "project_id": pid, "html": html})
        except Exception as e:  # noqa: BLE001
            yield _sse({"type": "error", "message": str(e)})

    return StreamingResponse(
        event_stream(), media_type="text/event-stream", headers=_STREAM_HEADERS
    )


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
