"""持久化 Agent 循环：思考、工具、观察、等待与恢复。"""

import json
import threading
import time
from typing import Any

from app.ai.agent_prompt import AGENT_SYSTEM, AGENT_TOOLS
from app.ai.client import llm_chat_tools
from app.ai.tools import execute, project_context
from app.services import agent_service

MAX_TOOL_STEPS = 12
_active_guard = threading.Lock()
_active: set[str] = set()


def start(run_id: str) -> bool:
    """幂等启动后台运行。"""
    with _active_guard:
        if run_id in _active:
            return False
        _active.add(run_id)
    threading.Thread(target=_worker, args=(run_id,), daemon=True).start()
    return True


def _worker(run_id: str) -> None:
    try:
        _run(run_id)
    except Exception as exc:  # noqa: BLE001
        run = agent_service.get_run(run_id)
        if run and run.status not in {"succeeded", "failed", "cancelled"}:
            message = str(exc)
            agent_service.update_run(run_id, status="failed", error=message)
            agent_service.append_event(run_id, "run_failed", {"message": message})
    finally:
        with _active_guard:
            _active.discard(run_id)


def _run(run_id: str) -> None:
    run = agent_service.get_run(run_id)
    if not run or run.status in {"succeeded", "cancelled"}:
        return
    context = agent_service.get_context(run)
    messages: list[dict[str, Any]] = context.setdefault("messages", [])
    agent_service.update_run(run_id, status="running", error="", context=context)
    agent_service.append_event(run_id, "run_started", {"resumed": bool(context.get("tool_steps")), "project_id": run.project_id})

    for _ in range(MAX_TOOL_STEPS - int(context.get("tool_steps") or 0)):
        latest = agent_service.get_run(run_id)
        if not latest or latest.status == "cancelled":
            return
        context["tool_steps"] = int(context.get("tool_steps") or 0) + 1
        system = AGENT_SYSTEM
        if run.project_id:
            system += "\n\n" + project_context(run.project_id)
        message_id = f"{run_id}:{context['tool_steps']}"
        emitted_text = False
        pending_text: list[str] = []
        last_text_emit = time.monotonic()

        def flush_text() -> None:
            nonlocal last_text_emit
            if not pending_text:
                return
            agent_service.append_event(run_id, "text_delta", {
                "content": "".join(pending_text), "message_id": message_id,
            })
            pending_text.clear()
            last_text_emit = time.monotonic()

        def emit_text(delta: str) -> None:
            nonlocal emitted_text
            emitted_text = True
            pending_text.append(delta)
            if sum(map(len, pending_text)) >= 24 or time.monotonic() - last_text_emit >= 0.08:
                flush_text()

        response = llm_chat_tools(
            [{"role": "system", "content": system}, *messages],
            AGENT_TOOLS,
            on_text_delta=emit_text,
        )
        flush_text()
        content = str(response.get("content") or "").strip()
        calls = response.get("tool_calls") or []
        if content and not emitted_text:
            agent_service.append_event(run_id, "text_delta", {
                "content": content, "message_id": message_id,
            })
        if not calls:
            messages.append({"role": "assistant", "content": content or "已完成。"})
            context["messages"] = messages
            agent_service.update_run(run_id, status="succeeded", context=context)
            agent_service.append_event(run_id, "run_completed", {"message": content or "已完成", "project_id": run.project_id})
            return

        raw_call = calls[0]
        name = str(raw_call.get("name") or "")
        args = raw_call.get("arguments") or {}
        call_id = f"{run_id}:{raw_call.get('id') or context['tool_steps']}"
        assistant_call = {
            "role": "assistant", "content": content or None,
            "tool_calls": [{
                "id": call_id, "type": "function",
                "function": {"name": name, "arguments": json.dumps(args, ensure_ascii=False)},
            }],
        }
        messages.append(assistant_call)
        call = agent_service.create_tool_call(run_id, call_id, int(context["tool_steps"]), name, args)
        agent_service.append_event(run_id, "tool_started", {"tool_call": agent_service.tool_dict(call)})

        def emit_progress(event: dict) -> None:
            agent_service.append_event(run_id, "export_progress", {"tool_call_id": call_id, **event})

        try:
            outcome = execute(name, args, agent_service.run_dict(run), context, emit_progress)
            result = outcome.get("result") or {}
            waiting = outcome.get("waiting")
            if waiting:
                call = agent_service.update_tool_call(call_id, status="waiting", result=result)
                context["messages"] = messages
                context["waiting_call_id"] = call_id
                agent_service.update_run(run_id, status="waiting", context=context)
                agent_service.append_event(run_id, "tool_waiting", {
                    "tool_call": agent_service.tool_dict(call), "waiting_kind": waiting,
                })
                return
            call = agent_service.update_tool_call(call_id, status="succeeded", result=result)
            model_result = {key: value for key, value in result.items() if key != "document"}
            if "document" in result:
                model_result["document_updated"] = True
                model_result["scene_count"] = len((result.get("document") or {}).get("scenes") or [])
            messages.append({"role": "tool", "tool_call_id": call_id, "name": name, "content": json.dumps(model_result, ensure_ascii=False)})
            context["messages"] = messages
            context.pop("waiting_call_id", None)
            if result.get("project_id"):
                run.project_id = result["project_id"]
                agent_service.update_run(run_id, project_id=run.project_id)
            agent_service.update_run(run_id, context=context)
            agent_service.append_event(run_id, "tool_succeeded", {"tool_call": agent_service.tool_dict(call)})
            if result.get("document") or name == "previewHyperFrames":
                agent_service.append_event(run_id, "project_updated", result)
        except Exception as exc:  # noqa: BLE001
            message = str(exc)
            call = agent_service.update_tool_call(call_id, status="failed", error=message)
            agent_service.update_run(run_id, status="failed", error=message, context=context)
            agent_service.append_event(run_id, "tool_failed", {"tool_call": agent_service.tool_dict(call), "message": message})
            agent_service.append_event(run_id, "run_failed", {"message": message, "tool_call_id": call_id})
            return

    message = f"Agent 工具调用超过 {MAX_TOOL_STEPS} 次，已停止"
    agent_service.update_run(run_id, status="failed", error=message, context=context)
    agent_service.append_event(run_id, "run_failed", {"message": message})


def submit_response(run_id: str, call_id: str, action: str, value: Any) -> None:
    run = agent_service.get_run(run_id)
    call = agent_service.get_tool_call(call_id)
    if not run or not call or call.run_id != run_id:
        raise ValueError("等待中的工具不存在")
    if run.status != "waiting" or call.status != "waiting":
        raise ValueError("该工具已处理，请勿重复提交")
    result = json.loads(call.result_json or "{}")
    context = agent_service.get_context(run)
    if call.name == "askUser":
        answer = str(value or "").strip()
        if not answer:
            raise ValueError("回答不能为空")
        response = {"answer": answer}
        status = "succeeded"
    elif call.name in {"generateStoryPlan", "generateOutline"}:
        if action not in {"confirm", "revise"}:
            raise ValueError("大纲只能确认或修改")
        confirmed_outline = value if action == "confirm" and isinstance(value, dict) else result
        if action == "confirm":
            context["story" if call.name == "generateStoryPlan" else "outline"] = confirmed_outline
        response = {"decision": action, "story": confirmed_outline, "revision_request": value if action == "revise" else ""}
        status = "succeeded"
    elif call.name == "suggestImprovement":
        if action not in {"accept", "ignore"}:
            raise ValueError("建议只能采纳或忽略")
        response = {"decision": action, "selection": value}
        status = "succeeded" if action == "accept" else "rejected"
    else:
        raise ValueError("该工具不接受用户响应")

    call = agent_service.update_tool_call(call_id, status=status, response=response)
    messages = context.setdefault("messages", [])
    tool_output = {"result": result, "user_response": response}
    messages.append({"role": "tool", "tool_call_id": call_id, "name": call.name, "content": json.dumps(tool_output, ensure_ascii=False)})
    context["messages"] = messages
    context.pop("waiting_call_id", None)
    agent_service.update_run(run_id, status="queued", error="", context=context)
    agent_service.append_event(run_id, "tool_succeeded", {"tool_call": agent_service.tool_dict(call), "human_response": True})
    start(run_id)


def cancel(run_id: str) -> None:
    run = agent_service.get_run(run_id)
    if not run or run.status in {"succeeded", "failed", "cancelled"}:
        return
    agent_service.update_run(run_id, status="cancelled")
    agent_service.append_event(run_id, "run_failed", {"message": "已由用户停止", "cancelled": True})


def retry(run_id: str) -> None:
    run = agent_service.get_run(run_id)
    if not run or run.status != "failed":
        raise ValueError("只有失败的运行可以重试")
    context = agent_service.get_context(run)
    context.setdefault("messages", []).append({"role": "user", "content": "请重试刚才失败的任务，并避免重复已经成功的操作。"})
    context["tool_steps"] = max(0, int(context.get("tool_steps") or 1) - 1)
    agent_service.update_run(run_id, status="queued", error="", context=context)
    start(run_id)
