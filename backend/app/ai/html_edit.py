"""HTML 修改（流式）：点选修改、对话修改、剪辑指令统一入口。"""

from app.ai.client import llm_chat_stream
from app.ai.prompts import HTML_EDIT_SYSTEM


def messages(
    html: str,
    instruction: str,
    selector: str | None = None,
    element_html: str | None = None,
) -> list[dict[str, str]]:
    if selector:
        user = (
            f"修改指令：{instruction}\n\n"
            f"目标元素 CSS 选择器：{selector}\n"
            f"目标元素当前 outerHTML：\n{element_html or '(未知)'}\n\n"
            f"完整 HTML：\n{html}\n\n请输出修改后的完整 HTML。"
        )
    else:
        user = (
            f"修改指令：{instruction}\n\n"
            f"完整 HTML：\n{html}\n\n请输出修改后的完整 HTML。"
        )
    return [
        {"role": "system", "content": HTML_EDIT_SYSTEM},
        {"role": "user", "content": user},
    ]


def stream(
    html: str,
    instruction: str,
    selector: str | None = None,
    element_html: str | None = None,
    *,
    use_pro: bool = False,
):
    """流式修改 HTML，逐段 yield 文本 delta。"""
    yield from llm_chat_stream(
        messages(html, instruction, selector, element_html),
        use_pro=use_pro,
        max_tokens=32768,
        temperature=0.4,
    )


def clean(raw: str) -> str:
    """与 html_gen.clean 相同的清理。"""
    from app.ai.html_gen import clean as _clean

    return _clean(raw)
