"""HTML 视频生成（流式）。"""

import json

from app.ai.client import llm_chat_stream
from app.ai.prompts import HTML_SYSTEM, THEMES


def messages(script: dict, theme: str) -> list[dict[str, str]]:
    script_text = json.dumps(script, ensure_ascii=False, indent=2)
    theme_desc = THEMES.get(theme, "现代简约风")
    return [
        {"role": "system", "content": HTML_SYSTEM},
        {
            "role": "user",
            "content": (
                f"主题风格：{theme}（{theme_desc}）\n\n"
                f"脚本：\n{script_text}\n\n"
                f"请生成符合契约的完整 HTML 视频代码。共 {len(script.get('pages', []))} 页，"
                f"data-duration 用脚本页旁白长度估算（每页 4-6 秒）。"
            ),
        },
    ]


def stream(script: dict, theme: str = "商务", *, use_pro: bool = False):
    """流式生成 HTML，逐段 yield 文本 delta。"""
    yield from llm_chat_stream(
        messages(script, theme),
        use_pro=use_pro,
        max_tokens=32768,
        temperature=0.7,
    )


def clean(raw: str) -> str:
    """清理 AI 输出的 HTML：去除可能的代码围栏与首尾空白。"""
    import re

    text = raw.strip()
    m = re.match(r"^```(?:html)?\s*", text, re.IGNORECASE)
    if m:
        text = text[m.end():]
    if text.endswith("```"):
        text = text[:-3]
    text = text.strip()
    # 确保以 <!DOCTYPE 或 <html 开头
    idx = min(
        [i for i in (text.lower().find("<!doctype"), text.lower().find("<html")) if i != -1]
        or [0]
    )
    return text[idx:]
