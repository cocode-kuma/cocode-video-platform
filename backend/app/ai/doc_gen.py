"""ProjectDocument 生成（流式）。直接让 AI 输出完整 JSON 文档。"""

import json

from app.ai.client import llm_chat_stream
from app.ai.doc_schema import validate_document
from app.ai.prompts import DOC_SYSTEM, DOC_THEMES

_ASPECT = {"16:9": (1280, 720), "9:16": (720, 1280), "1:1": (1080, 1080)}


def messages(
    topic: str,
    aspect: str = "16:9",
    theme: str = "商务",
    *,
    context: str | None = None,
    template: str | None = None,
) -> list[dict[str, str]]:
    w, h = _ASPECT.get(aspect, (1280, 720))
    theme_desc = DOC_THEMES.get(theme, "现代简约风")
    user = (
        f"主题：{topic}\n"
        f"画幅：{aspect}（{w}x{h}）\n"
        f"风格倾向：{theme}（{theme_desc}）\n"
    )
    if template:
        user += f"\n场景模板指引（请遵循其组件选择/配色/节奏建议）：\n{template}\n"
    if context:
        user += f"\n参考素材（文章/文档正文，请据此创作，可提炼数据与要点）：\n{context[:2000]}\n"
    user += "\n请直接输出 ProjectDocument JSON（8-15 页，三层内容分离，每页≥2种组件≥2个动画）。"
    return [
        {"role": "system", "content": DOC_SYSTEM},
        {"role": "user", "content": user},
    ]


def stream(
    topic: str,
    aspect: str = "16:9",
    theme: str = "商务",
    *,
    context: str | None = None,
    template: str | None = None,
    use_pro: bool = False,
):
    """流式生成文档，逐段 yield 文本 delta。"""
    yield from llm_chat_stream(
        messages(topic, aspect, theme, context=context, template=template),
        use_pro=use_pro,
        max_tokens=32768,
        temperature=0.85,
    )


def parse(raw: str) -> dict:
    """解析并规范化 ProjectDocument。"""
    from app.ai.client import _extract_json

    data = _extract_json(raw)
    return validate_document(data)
