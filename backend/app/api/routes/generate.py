"""DirectorDocument V2 生成与镜头增量修改，全部 SSE 流式。

生成在独立守护线程中执行：客户端断开（如刷新）后线程继续跑完并落库，
刷新后的客户端通过轮询项目 status 即可拿到结果，不会重复生成。
"""

import json
import queue
import threading

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from app.ai import doc_edit, doc_gen
from app.api.routes.auth import current_user
from app.models.user import User
from app.schemas.project import DocEditRequest, DocRequest
from app.services import project_service, user_service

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


@router.post("/doc")
def gen_doc(req: DocRequest, user: User = Depends(current_user)):
    """V2.0：流式生成完整 DirectorDocument。无 project_id 则新建。"""

    # 配额校验（演示用户与 Pro 不受限）
    if not user_service.can_generate(user):
        raise HTTPException(
            status_code=402,
            detail="本月免费配额已用完，升级 Pro 即可无限生成",
        )

    proj = project_service.get(req.project_id) if req.project_id else None
    if proj and not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403, detail="无权修改该项目")
    if proj:
        pid = proj.id
    else:
        pid = project_service.create(topic=req.topic, theme=req.theme, user_id=user.id).id
    project_service.set_status(pid, "generating_doc")

    def worker(q):
        try:
            buf: list[str] = []
            for delta in doc_gen.stream(
                req.topic, req.aspect, req.theme,
                context=req.context, template=req.template, use_pro=req.use_pro,
            ):
                buf.append(delta)
                _put(q, ("delta", delta))
            document = doc_gen.parse("".join(buf))
            project_service.save_document(pid, document)
            from app.services.hyperframes_compiler import compile_project
            compile_project(pid, document)
            project_service.save_version(pid, document, label="生成视频")
            user_service.increment_quota(user.id)
            project_service.set_status(pid, "idle")
            _put(q, ("done", {"type": "done", "project_id": pid, "document": document}))
        except Exception as e:  # noqa: BLE001
            project_service.set_status(pid, "error")
            _put(q, ("error", str(e)))

    return _stream_response(pid, worker)


@router.post("/doc-edit")
def gen_doc_edit(req: DocEditRequest, user: User = Depends(current_user)):
    """V2.0：按场景或镜头执行自然语言增量修改。"""

    pid = req.project_id
    proj = project_service.get(pid) if pid else None
    if not proj or not proj.document:
        return StreamingResponse(
            iter([_sse({"type": "error", "message": "项目无文档，请先生成视频"})]),
            media_type="text/event-stream", headers=_STREAM_HEADERS,
        )
    if not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403, detail="无权修改该项目")

    document = project_service.to_dict(proj).get("document") or {}
    project_service.set_status(pid, "generating_edit")

    def worker(q):
        try:
            buf: list[str] = []
            for delta in doc_edit.stream(
                document, req.instruction,
                scene_id=req.scene_id, shot_id=req.shot_id, page_id=req.page_id, element_id=req.element_id,
                use_pro=req.use_pro,
            ):
                buf.append(delta)
                _put(q, ("delta", delta))
            new_doc = doc_edit.apply(
                document, "".join(buf), scene_id=req.scene_id, shot_id=req.shot_id, page_id=req.page_id, element_id=req.element_id,
            )
            from app.ai.director_schema import validate_director_document
            new_doc = validate_director_document(new_doc)
            project_service.save_document(pid, new_doc)
            from app.services.hyperframes_compiler import compile_project
            affected = doc_edit.affected_scene_ids("".join(buf))
            compile_project(pid, new_doc, affected_scene_ids=affected or None)
            project_service.save_version(pid, new_doc, label=f"修改：{req.instruction[:24]}")
            project_service.set_status(pid, "idle")
            _put(q, ("done", {"type": "done", "project_id": pid, "document": new_doc}))
        except Exception as e:  # noqa: BLE001
            project_service.set_status(pid, "error")
            _put(q, ("error", str(e)))

    return _stream_response(pid, worker)


@router.post("/projects/{project_id}/page-action")
def page_action(project_id: str, body: dict, user: User = Depends(current_user)):
    """仅供未迁移 V1 客户端读取；V2 项目明确拒绝页面操作。"""
    current = project_service.get(project_id)
    if not current:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(current, user.id):
        raise HTTPException(status_code=403, detail="无权修改该项目")
    if (project_service.to_dict(current).get("document") or {}).get("version") == 2:
        raise HTTPException(status_code=409, detail="V2 项目不支持页面操作，请编辑故事、场景或镜头")
    action = body.get("action")
    index = int(body.get("index", 0))
    target = body.get("target")
    proj = project_service.apply_page_action(project_id, action, index, target)
    if not proj:
        return {"ok": False, "message": "操作失败：项目或页面不存在"}
    data = project_service.to_dict(proj)
    if data.get("document"):
        project_service.save_version(project_id, data["document"], label=f"{action}第{index}页")
    return {
        "ok": True,
        "project": data,
    }
