"""Agent 持久化服务：运行、工具、事件、幂等和可重放订阅。"""

import json
import threading
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import func

from app.core.database import SessionLocal
from app.models.agent import AgentEvent, AgentRun, AgentToolCall

_locks_guard = threading.Lock()
_run_locks: dict[str, threading.Lock] = {}


def run_lock(run_id: str) -> threading.Lock:
    with _locks_guard:
        return _run_locks.setdefault(run_id, threading.Lock())


def _loads(raw: str, default: Any) -> Any:
    try:
        return json.loads(raw) if raw else default
    except (TypeError, json.JSONDecodeError):
        return default


def create_run(*, user_id: str, project_id: str, message: str, client_request_id: str, context: dict) -> AgentRun:
    db = SessionLocal()
    try:
        old = db.query(AgentRun).filter(
            AgentRun.user_id == user_id,
            AgentRun.client_request_id == client_request_id,
        ).first()
        if old:
            db.expunge(old)
            return old
        run = AgentRun(
            id=str(uuid.uuid4()), user_id=user_id, project_id=project_id,
            input_message=message, client_request_id=client_request_id,
            context_json=json.dumps(context, ensure_ascii=False), status="queued",
        )
        db.add(run)
        db.commit()
        db.refresh(run)
        db.expunge(run)
        return run
    finally:
        db.close()


def get_run(run_id: str) -> AgentRun | None:
    db = SessionLocal()
    try:
        run = db.get(AgentRun, run_id)
        if run:
            db.expunge(run)
        return run
    finally:
        db.close()


def get_active_for_project(project_id: str, user_id: str) -> AgentRun | None:
    db = SessionLocal()
    try:
        run = db.query(AgentRun).filter(
            AgentRun.project_id == project_id,
            AgentRun.user_id == user_id,
            AgentRun.status.in_(["queued", "running", "waiting"]),
        ).order_by(AgentRun.updated_at.desc()).first()
        if run:
            db.expunge(run)
        return run
    finally:
        db.close()


def get_latest_for_project(project_id: str, user_id: str) -> AgentRun | None:
    db = SessionLocal()
    try:
        run = db.query(AgentRun).filter(
            AgentRun.project_id == project_id, AgentRun.user_id == user_id,
        ).order_by(AgentRun.updated_at.desc()).first()
        if run:
            db.expunge(run)
        return run
    finally:
        db.close()


def list_runs_for_project(project_id: str, user_id: str, limit: int = 200) -> list[AgentRun]:
    db = SessionLocal()
    try:
        items = db.query(AgentRun).filter(
            AgentRun.project_id == project_id, AgentRun.user_id == user_id,
        ).order_by(AgentRun.created_at.desc()).limit(limit).all()
        items.reverse()
        db.expunge_all()
        return items
    finally:
        db.close()


def list_recoverable() -> list[str]:
    db = SessionLocal()
    try:
        items = db.query(AgentRun.id).filter(AgentRun.status.in_(["queued", "running"])).all()
        return [item[0] for item in items]
    finally:
        db.close()


def update_run(run_id: str, **fields: Any) -> AgentRun:
    db = SessionLocal()
    try:
        run = db.get(AgentRun, run_id)
        if not run:
            raise ValueError("Agent 运行不存在")
        for key, value in fields.items():
            if key == "context" and isinstance(value, dict):
                run.context_json = json.dumps(value, ensure_ascii=False)
            elif hasattr(run, key):
                setattr(run, key, value)
        run.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(run)
        db.expunge(run)
        return run
    finally:
        db.close()


def get_context(run: AgentRun) -> dict:
    return _loads(run.context_json, {})


def append_event(run_id: str, event_type: str, payload: dict | None = None) -> dict:
    with run_lock(f"event:{run_id}"):
        db = SessionLocal()
        try:
            seq = int(db.query(func.max(AgentEvent.seq)).filter(AgentEvent.run_id == run_id).scalar() or 0) + 1
            event = AgentEvent(
                id=str(uuid.uuid4()), run_id=run_id, seq=seq, type=event_type,
                payload_json=json.dumps(payload or {}, ensure_ascii=False),
            )
            db.add(event)
            db.commit()
            return event_dict(event)
        finally:
            db.close()


def list_events(run_id: str, after_seq: int = 0) -> list[dict]:
    db = SessionLocal()
    try:
        items = db.query(AgentEvent).filter(
            AgentEvent.run_id == run_id, AgentEvent.seq > after_seq,
        ).order_by(AgentEvent.seq.asc()).limit(1000).all()
        return [event_dict(e) for e in items]
    finally:
        db.close()


def list_text_events(run_id: str) -> list[dict]:
    """加载可见的历史正文；进度心跳不进入历史响应，避免旧导出拖慢页面。"""
    db = SessionLocal()
    try:
        items = db.query(AgentEvent).filter(
            AgentEvent.run_id == run_id, AgentEvent.type == "text_delta",
        ).order_by(AgentEvent.seq.asc()).limit(5000).all()
        return [event_dict(event) for event in items]
    finally:
        db.close()


def event_dict(event: AgentEvent) -> dict:
    return {
        "run_id": event.run_id, "seq": event.seq, "type": event.type,
        "timestamp": event.created_at.isoformat() + "Z",
        "payload": _loads(event.payload_json, {}),
    }


def create_tool_call(run_id: str, call_id: str, seq: int, name: str, args: dict) -> AgentToolCall:
    db = SessionLocal()
    try:
        old = db.get(AgentToolCall, call_id)
        if old:
            db.expunge(old)
            return old
        call = AgentToolCall(
            id=call_id, run_id=run_id, seq=seq, name=name,
            args_json=json.dumps(args, ensure_ascii=False), status="running",
        )
        db.add(call)
        db.commit()
        db.refresh(call)
        db.expunge(call)
        return call
    finally:
        db.close()


def get_tool_call(call_id: str) -> AgentToolCall | None:
    db = SessionLocal()
    try:
        call = db.get(AgentToolCall, call_id)
        if call:
            db.expunge(call)
        return call
    finally:
        db.close()


def update_tool_call(call_id: str, *, status: str, result: Any = None, response: Any = None, error: str = "") -> AgentToolCall:
    db = SessionLocal()
    try:
        call = db.get(AgentToolCall, call_id)
        if not call:
            raise ValueError("工具调用不存在")
        call.status = status
        if result is not None:
            call.result_json = json.dumps(result, ensure_ascii=False)
        if response is not None:
            call.response_json = json.dumps(response, ensure_ascii=False)
        call.error = error
        call.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(call)
        db.expunge(call)
        return call
    finally:
        db.close()


def list_tool_calls(run_id: str) -> list[dict]:
    db = SessionLocal()
    try:
        items = db.query(AgentToolCall).filter(AgentToolCall.run_id == run_id).order_by(AgentToolCall.seq.asc()).all()
        return [tool_dict(c) for c in items]
    finally:
        db.close()


def tool_dict(call: AgentToolCall) -> dict:
    return {
        "id": call.id, "run_id": call.run_id, "seq": call.seq, "name": call.name,
        "status": call.status, "args": _loads(call.args_json, {}),
        "result": _loads(call.result_json, {}), "response": _loads(call.response_json, {}),
        "error": call.error, "created_at": call.created_at.isoformat() + "Z",
        "updated_at": call.updated_at.isoformat() + "Z",
    }


def run_dict(run: AgentRun, *, include_text_events: bool = False) -> dict:
    result = {
        "id": run.id, "project_id": run.project_id, "user_id": run.user_id,
        "status": run.status, "input_message": run.input_message, "error": run.error,
        "context": get_context(run), "tool_calls": list_tool_calls(run.id),
        "created_at": run.created_at.isoformat() + "Z", "updated_at": run.updated_at.isoformat() + "Z",
    }
    if include_text_events:
        result["text_events"] = list_text_events(run.id)
    return result
