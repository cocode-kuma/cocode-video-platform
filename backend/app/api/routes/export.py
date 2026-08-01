"""导出路由：HTML 下载 + MP4 流式渲染（SSE 进度）。"""

import json

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse, StreamingResponse

from app.services import export_service

router = APIRouter()

_SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


@router.get("/export/html/{project_id}")
def export_html(project_id: str):
    html = export_service.download_html(project_id)
    if not html:
        raise HTTPException(status_code=404, detail="项目不存在或无 HTML")
    return HTMLResponse(
        content=html,
        headers={
            "Content-Disposition": 'attachment; filename="video.html"',
            "Content-Type": "text/html; charset=utf-8",
        },
    )


@router.post("/export/mp4/{project_id}")
def export_mp4(project_id: str):
    def event_stream():
        try:
            for ev in export_service.render_mp4(project_id):
                yield f"data: {json.dumps(ev, ensure_ascii=False)}\n\n"
        except Exception as e:  # noqa: BLE001
            yield f"data: {json.dumps({'type':'error','message':str(e)}, ensure_ascii=False)}\n\n"

    return StreamingResponse(
        event_stream(), media_type="text/event-stream", headers=_SSE_HEADERS
    )
