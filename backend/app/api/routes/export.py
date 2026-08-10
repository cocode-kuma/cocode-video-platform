"""导出路由：Remotion 源码工程下载 + MP4 流式渲染（SSE 进度）。"""

import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response, StreamingResponse

from app.services import export_service
from app.api.routes.auth import current_user
from app.models.user import User
from app.services import project_service

router = APIRouter()

_SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


@router.get("/export/source/{project_id}")
def export_source(project_id: str, user: User = Depends(current_user)):
    """下载可独立渲染的 Remotion 源码工程（zip，含当前视频数据）。"""
    proj = project_service.get(project_id)
    if not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403 if proj else 404, detail="无权访问该项目" if proj else "项目不存在")
    data = export_service.download_source(project_id)
    if not data:
        raise HTTPException(status_code=404, detail="项目不存在或无文档")
    return Response(
        content=data,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="remotion-source.zip"'},
    )


@router.post("/export/mp4/{project_id}")
def export_mp4(project_id: str, user: User = Depends(current_user)):
    proj = project_service.get(project_id)
    if not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403 if proj else 404, detail="无权访问该项目" if proj else "项目不存在")
    def event_stream():
        try:
            for ev in export_service.render_mp4(project_id):
                yield f"data: {json.dumps(ev, ensure_ascii=False)}\n\n"
        except Exception as e:  # noqa: BLE001
            yield f"data: {json.dumps({'type':'error','message':str(e)}, ensure_ascii=False)}\n\n"

    return StreamingResponse(
        event_stream(), media_type="text/event-stream", headers=_SSE_HEADERS
    )
