"""AI 客户端：LLM（文本，流式）+ TTS（语音）。

LLM 端点：标准 OpenAI /chat/completions，stream=True，模型带 reasoning，需大 max_tokens。
TTS 端点：走 /chat/completions，文本放在 assistant 消息，返回 base64 WAV。
"""

import base64
import json
from collections.abc import Iterator
from typing import Any, Callable

import httpx

from app.core.config import (
    LLM_API_KEY,
    LLM_BASE_URL,
    LLM_MODEL,
    LLM_MODEL_PRO,
    LLM_TIMEOUT,
    TTS_API_KEY,
    TTS_BASE_URL,
    TTS_MODEL,
    TTS_TIMEOUT,
)


class AIError(Exception):
    """AI 调用失败。"""


def _model(use_pro: bool) -> str:
    return LLM_MODEL_PRO if use_pro else LLM_MODEL


def llm_chat_stream(
    messages: list[dict[str, str]],
    *,
    use_pro: bool = False,
    max_tokens: int = 8192,
    temperature: float = 0.7,
) -> Iterator[str]:
    """流式调用 LLM，逐段 yield 文本 delta。

    自动跳过 reasoning_content，只输出正式 content。
    """
    payload = {
        "model": _model(use_pro),
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
        "stream": True,
    }
    headers = {"Authorization": f"Bearer {LLM_API_KEY}"}
    url = f"{LLM_BASE_URL}/chat/completions"
    try:
        with httpx.Client(timeout=LLM_TIMEOUT) as client:
            with client.stream("POST", url, json=payload, headers=headers) as resp:
                if resp.status_code != 200:
                    body = resp.read().decode("utf-8", "ignore")
                    raise AIError(f"LLM 返回 {resp.status_code}：{body[:300]}")
                for line in resp.iter_lines():
                    if not line or not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    choices = chunk.get("choices") or []
                    if not choices:
                        continue
                    delta = choices[0].get("delta", {})
                    content = delta.get("content")
                    if content:
                        yield content
    except httpx.HTTPError as e:
        raise AIError(f"LLM 网络错误：{e}") from e


def llm_chat(
    messages: list[dict[str, str]],
    *,
    use_pro: bool = False,
    max_tokens: int = 8192,
    temperature: float = 0.7,
) -> str:
    """收集流式输出，返回完整文本（内部仍走流式）。"""
    return "".join(
        llm_chat_stream(
            messages,
            use_pro=use_pro,
            max_tokens=max_tokens,
            temperature=temperature,
        )
    )


def llm_chat_json(
    messages: list[dict[str, str]],
    *,
    use_pro: bool = False,
    max_tokens: int = 8192,
    temperature: float = 0.5,
) -> Any:
    """流式收集后解析 JSON，自动剥离 ```json 围栏与首尾多余文本。"""
    raw = llm_chat(
        messages, use_pro=use_pro, max_tokens=max_tokens, temperature=temperature
    )
    return _extract_json(raw)


def llm_chat_tools(
    messages: list[dict[str, Any]],
    tools: list[dict[str, Any]],
    *,
    use_pro: bool = False,
    max_tokens: int = 4096,
    temperature: float = 0.3,
    on_text_delta: Callable[[str], None] | None = None,
) -> dict[str, Any]:
    """流式调用 function tools，实时转发正文并组装工具参数。"""
    payload = {
        "model": _model(use_pro),
        "messages": messages,
        "tools": tools,
        "tool_choice": "auto",
        "max_tokens": max_tokens,
        "temperature": temperature,
        "stream": True,
    }
    content_parts: list[str] = []
    streamed_calls: dict[int, dict[str, str]] = {}
    try:
        with httpx.Client(timeout=LLM_TIMEOUT) as client:
            with client.stream(
                "POST", f"{LLM_BASE_URL}/chat/completions", json=payload,
                headers={"Authorization": f"Bearer {LLM_API_KEY}"},
            ) as resp:
                if resp.status_code != 200:
                    body = resp.read().decode("utf-8", "ignore")
                    raise AIError(f"LLM 返回 {resp.status_code}：{body[:300]}")
                for line in resp.iter_lines():
                    if not line or not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    choices = chunk.get("choices") or []
                    if not choices:
                        continue
                    delta = choices[0].get("delta") or {}
                    content = delta.get("content")
                    if isinstance(content, str) and content:
                        content_parts.append(content)
                        if on_text_delta:
                            on_text_delta(content)
                    for position, part in enumerate(delta.get("tool_calls") or []):
                        index = int(part.get("index", position))
                        current = streamed_calls.setdefault(index, {"id": "", "name": "", "arguments": ""})
                        if part.get("id"):
                            current["id"] = str(part["id"])
                        function = part.get("function") or {}
                        if function.get("name"):
                            current["name"] += str(function["name"])
                        if function.get("arguments"):
                            current["arguments"] += str(function["arguments"])
    except httpx.HTTPError as e:
        raise AIError(f"LLM 网络错误：{e}") from e

    calls: list[dict[str, Any]] = []
    for index in sorted(streamed_calls):
        call = streamed_calls[index]
        raw_args = call["arguments"] or "{}"
        try:
            args = json.loads(raw_args)
        except json.JSONDecodeError:
            args = {}
        calls.append({
            "id": call["id"] or f"call_{len(calls) + 1}",
            "name": call["name"],
            "arguments": args if isinstance(args, dict) else {},
        })
    return {"content": "".join(content_parts), "tool_calls": calls}


def _extract_json(text: str) -> Any:
    import re

    text = text.strip()
    fence = re.search(r"```(?:json)?\s*(.*?)\s*```", text, re.DOTALL)
    if fence:
        text = fence.group(1).strip()
    candidates = [i for i in (text.find("{"), text.find("[")) if i != -1]
    start = min(candidates) if candidates else -1
    if start == -1:
        raise AIError(f"LLM 输出无 JSON：{text[:200]}")
    closer = "}" if text[start] == "{" else "]"
    end = text.rfind(closer)
    if end == -1 or end < start:
        raise AIError(f"LLM 输出 JSON 不完整：{text[:200]}")
    try:
        return json.loads(text[start : end + 1])
    except json.JSONDecodeError as e:
        raise AIError(f"LLM JSON 解析失败：{e}；原文：{text[:200]}") from e


def tts(text: str, voice: str = "mimo_default") -> bytes:
    """调用 TTS，返回 WAV 音频字节。

    文本放在 assistant 角色消息里（该端点强制要求）。
    """
    if not text.strip():
        raise AIError("TTS 文本为空")
    payload = {
        "model": TTS_MODEL,
        "modalities": ["text", "audio"],
        "audio": {"voice": voice, "format": "wav"},
        "messages": [{"role": "assistant", "content": text}],
    }
    try:
        resp = httpx.post(
            f"{TTS_BASE_URL}/chat/completions",
            json=payload,
            headers={
                "Authorization": f"Bearer {TTS_API_KEY}",
                "Content-Type": "application/json",
            },
            timeout=TTS_TIMEOUT,
        )
    except httpx.HTTPError as e:
        raise AIError(f"TTS 网络错误：{e}") from e

    if resp.status_code != 200:
        raise AIError(f"TTS 返回 {resp.status_code}：{resp.text[:300]}")

    data = resp.json()
    try:
        audio_b64 = data["choices"][0]["message"]["audio"]["data"]
    except (KeyError, IndexError, TypeError) as e:
        raise AIError(f"TTS 响应结构异常：{e}") from e

    return base64.b64decode(audio_b64)
