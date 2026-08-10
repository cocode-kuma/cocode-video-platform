"""V1.5 Agent API：持久化运行、可重放 SSE、人工响应与恢复。"""

import json
import time

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse

from app.ai import agent_loop
from app.api.routes.auth import current_user
from app.models.user import User
from app.schemas.agent import AgentRetryRequest, AgentRunCreate, AgentToolResponse
from app.services import agent_service, project_service

router = APIRouter()
_SSE_HEADERS = {"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"}


def _owned_run(run_id: str, user: User):
    run = agent_service.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Agent 运行不存在")
    if run.user_id != user.id:
        raise HTTPException(status_code=403, detail="无权访问该运行")
    return run


@router.post("/runs")
def create_run(req: AgentRunCreate, user: User = Depends(current_user)):
    if req.project_id:
        project = project_service.get(req.project_id)
        if not project:
            raise HTTPException(status_code=404, detail="项目不存在")
        if not project_service.is_owned_by(project, user.id):
            raise HTTPException(status_code=403, detail="无权操作该项目")
    else:
        project = project_service.create(
            title="新视频", topic=req.message[:200], theme=req.theme, user_id=user.id,
        )
    context = {
        "aspect": req.aspect, "theme": req.theme, "template": req.template,
        "source_context": req.context, "topic": project.topic,
        "messages": [{"role": "user", "content": req.message}], "tool_steps": 0,
    }
    run = agent_service.create_run(
        user_id=user.id, project_id=project.id, message=req.message,
        client_request_id=req.client_request_id, context=context,
    )
    if not agent_service.list_events(run.id):
        agent_service.append_event(run.id, "run_started", {"queued": True, "project_id": project.id})
    agent_loop.start(run.id)
    return agent_service.run_dict(agent_service.get_run(run.id) or run)


@router.get("/projects/{project_id}/active")
def active_run(project_id: str, user: User = Depends(current_user)):
    project = project_service.get(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(project, user.id):
        raise HTTPException(status_code=403, detail="无权访问该项目")
    run = agent_service.get_active_for_project(project_id, user.id)
    return agent_service.run_dict(run) if run else None


@router.get("/projects/{project_id}/latest")
def latest_run(project_id: str, user: User = Depends(current_user)):
    project = project_service.get(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(project, user.id):
        raise HTTPException(status_code=403, detail="无权访问该项目")
    run = agent_service.get_latest_for_project(project_id, user.id)
    return agent_service.run_dict(run) if run else None


@router.get("/projects/{project_id}/runs")
def project_runs(project_id: str, user: User = Depends(current_user)):
    project = project_service.get(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(project, user.id):
        raise HTTPException(status_code=403, detail="无权访问该项目")
    return [agent_service.run_dict(run, include_text_events=True) for run in agent_service.list_runs_for_project(project_id, user.id)]


@router.get("/runs/{run_id}")
def get_run(run_id: str, user: User = Depends(current_user)):
    return agent_service.run_dict(_owned_run(run_id, user))


@router.get("/runs/{run_id}/events")
def stream_events(
    run_id: str,
    after_seq: int = Query(default=0, ge=0),
    user: User = Depends(current_user),
):
    _owned_run(run_id, user)

    def events():
        cursor = after_seq
        idle_ticks = 0
        while True:
            batch = agent_service.list_events(run_id, cursor)
            if batch:
                idle_ticks = 0
                for event in batch:
                    cursor = max(cursor, int(event["seq"]))
                    yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
            else:
                idle_ticks += 1
                run = agent_service.get_run(run_id)
                if not run or run.status in {"succeeded", "failed", "cancelled"}:
                    return
                if idle_ticks % 150 == 0:
                    heartbeat = {"run_id": run_id, "seq": cursor, "type": "heartbeat", "timestamp": "", "payload": {}}
                    yield f"data: {json.dumps(heartbeat)}\n\n"
                time.sleep(0.1)

    return StreamingResponse(events(), media_type="text/event-stream", headers=_SSE_HEADERS)


@router.post("/runs/{run_id}/tool-calls/{call_id}/response")
def respond_tool(run_id: str, call_id: str, req: AgentToolResponse, user: User = Depends(current_user)):
    _owned_run(run_id, user)
    try:
        agent_loop.submit_response(run_id, call_id, req.action, req.value)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return agent_service.run_dict(_owned_run(run_id, user))


@router.post("/runs/{run_id}/cancel")
def cancel_run(run_id: str, user: User = Depends(current_user)):
    _owned_run(run_id, user)
    agent_loop.cancel(run_id)
    return agent_service.run_dict(_owned_run(run_id, user))


@router.post("/runs/{run_id}/retry")
def retry_run(run_id: str, _: AgentRetryRequest, user: User = Depends(current_user)):
    _owned_run(run_id, user)
    try:
        agent_loop.retry(run_id)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return agent_service.run_dict(_owned_run(run_id, user))
