"""增量修改（流式）：定位目标小块 -> AI 只改这块 -> 后端合并回文档。

三种模式：
- element：点选某元素，AI 返回修改后的该元素
- page：选中某页，AI 返回修改后的该页
- ops：无具体目标（自然语言对话），AI 返回操作列表，后端逐条应用
"""

import json

from app.ai.client import llm_chat_stream
from app.ai.doc_schema import (
    apply_ops,
    find_element,
    find_page,
    outline,
    replace_element,
    replace_page,
    validate_document,
)
from app.ai.prompts import (
    DOC_EDIT_ELEMENT_SYSTEM,
    DOC_EDIT_OPS_SYSTEM,
    DOC_EDIT_PAGE_SYSTEM,
)


def _extract_block_json(raw: str):
    """AI 返回单个 JSON 对象或 {ops:[...]}。"""
    from app.ai.client import _extract_json

    return _extract_json(raw)


def edit_element_messages(document: dict, page_id: str, element_id: str, instruction: str):
    el = find_element(document, page_id, element_id)
    if not el:
        raise ValueError(f"找不到元素 {page_id}/{element_id}")
    return [
        {"role": "system", "content": DOC_EDIT_ELEMENT_SYSTEM},
        {
            "role": "user",
            "content": (
                f"修改指令：{instruction}\n\n"
                f"当前元素 JSON：\n{json.dumps(el, ensure_ascii=False, indent=2)}\n\n"
                f"请输出修改后的该元素 JSON。"
            ),
        },
    ]


def edit_page_messages(document: dict, page_id: str, instruction: str):
    page = find_page(document, page_id)
    if not page:
        raise ValueError(f"找不到页 {page_id}")
    return [
        {"role": "system", "content": DOC_EDIT_PAGE_SYSTEM},
        {
            "role": "user",
            "content": (
                f"修改指令：{instruction}\n\n"
                f"当前页 JSON：\n{json.dumps(page, ensure_ascii=False, indent=2)}\n\n"
                f"请输出修改后的该页 JSON。"
            ),
        },
    ]


def edit_ops_messages(document: dict, instruction: str):
    return [
        {"role": "system", "content": DOC_EDIT_OPS_SYSTEM},
        {
            "role": "user",
            "content": (
                f"修改指令：{instruction}\n\n"
                f"当前文档大纲：\n{outline(document)}\n\n"
                f"请输出操作列表 JSON。"
            ),
        },
    ]


def stream(
    document: dict,
    instruction: str,
    *,
    page_id: str | None = None,
    element_id: str | None = None,
    use_pro: bool = False,
):
    """流式修改。根据目标选择 prompt，逐段 yield 文本 delta。"""
    if element_id and page_id:
        msgs = edit_element_messages(document, page_id, element_id, instruction)
        max_tok = 4096
    elif page_id:
        msgs = edit_page_messages(document, page_id, instruction)
        max_tok = 8192
    else:
        msgs = edit_ops_messages(document, instruction)
        max_tok = 8192
    yield from llm_chat_stream(msgs, use_pro=use_pro, max_tokens=max_tok, temperature=0.4)


def apply(document: dict, raw: str, *, page_id: str | None = None, element_id: str | None = None) -> dict:
    """解析 AI 输出并合并回文档，返回新 document。"""
    data = _extract_block_json(raw)
    if element_id and page_id:
        if not isinstance(data, dict):
            raise ValueError("AI 输出不是元素对象")
        return replace_element(document, page_id, element_id, data)
    if page_id:
        if not isinstance(data, dict):
            raise ValueError("AI 输出不是页对象")
        return replace_page(document, page_id, data)
    # ops
    if isinstance(data, dict) and isinstance(data.get("ops"), list):
        return apply_ops(document, data["ops"])
    if isinstance(data, list):  # 容错：直接给了 ops 数组
        return apply_ops(document, data)
    raise ValueError("AI 输出无法识别为元素/页/操作列表")
