"""视频脚本生成（流式）。"""

import json

from app.ai.client import AIError, llm_chat_stream
from app.ai.prompts import SCRIPT_REVISION_SYSTEM, SCRIPT_SYSTEM


def messages(
    topic: str,
    feedback: str | None = None,
    prev_script: dict | None = None,
) -> list[dict[str, str]]:
    if feedback and prev_script:
        prev_text = json.dumps(prev_script, ensure_ascii=False, indent=2)
        return [
            {"role": "system", "content": SCRIPT_REVISION_SYSTEM},
            {
                "role": "user",
                "content": (
                    f"现有脚本：\n{prev_text}\n\n"
                    f"用户修改意见：{feedback}\n\n请输出调整后的完整脚本 JSON。"
                ),
            },
        ]
    return [
        {"role": "system", "content": SCRIPT_SYSTEM},
        {"role": "user", "content": f"主题：{topic}\n\n请生成视频脚本 JSON。"},
    ]


def stream(
    topic: str,
    feedback: str | None = None,
    prev_script: dict | None = None,
    *,
    use_pro: bool = False,
):
    """流式生成脚本，逐段 yield 文本 delta。"""
    yield from llm_chat_stream(
        messages(topic, feedback, prev_script),
        use_pro=use_pro,
        max_tokens=8192,
        temperature=0.8,
    )


def parse(raw: str) -> dict:
    """解析脚本 JSON 并校验。"""
    from app.ai.client import _extract_json

    data = _extract_json(raw)
    if not isinstance(data, dict) or "pages" not in data:
        raise AIError("脚本格式错误：缺少 pages")
    pages = data["pages"]
    if not isinstance(pages, list) or not pages:
        raise AIError("脚本格式错误：pages 为空")
    for i, p in enumerate(pages, 1):
        p.setdefault("index", i)
        p["index"] = i  # 强制连续编号
        p.setdefault("title", "")
        p.setdefault("content", "")
        p.setdefault("narration", p.get("title", ""))
        p.setdefault("duration", 5)
    data["pages"] = pages
    return data
