"""V1.5 Agent 工具注册与执行。"""

import copy
import json
import uuid
from collections.abc import Callable
from typing import Any

from app.ai import doc_edit, doc_gen
from app.ai.client import llm_chat_json
from app.ai.doc_schema import apply_ops, outline as document_outline, validate_document
from app.services import export_service, project_service

Progress = Callable[[dict], None]


def _project(run: dict) -> tuple[Any, dict]:
    project_id = run.get("project_id") or ""
    proj = project_service.get(project_id)
    if not proj:
        raise ValueError("项目不存在")
    if not project_service.is_owned_by(proj, run.get("user_id", "")):
        raise PermissionError("无权操作该项目")
    return proj, project_service.to_dict(proj)


def _expected(args: dict, current: int) -> int:
    value = args.get("expectedRevision")
    return int(value) if value is not None else current


def execute(name: str, args: dict, run: dict, context: dict, emit_progress: Progress) -> dict:
    if name == "askUser":
        question = str(args.get("question") or "").strip()
        if not question:
            raise ValueError("追问内容不能为空")
        return {"waiting": "user_input", "result": {"question": question, "options": args.get("options") or []}}

    if name == "generateOutline":
        topic = str(args.get("topic") or context.get("topic") or run.get("input_message") or "").strip()
        prompt = f"""请为视频生成可确认的大纲，只输出 JSON：
{{"title":"标题","sections":[{{"id":"s1","title":"段落标题","purpose":"本段目的","keyPoints":["要点"]}}]}}
主题：{topic}
受众：{args.get('audience') or '未指定'}
时长：{args.get('duration') or '约45秒'}
风格：{args.get('style') or context.get('theme') or '简洁专业'}
补充要求：{args.get('requirements') or ''}
要求 5-10 段，首段引入、末段行动号召。"""
        data = llm_chat_json(
            [{"role": "system", "content": "你是视频策划，只输出合法 JSON。"}, {"role": "user", "content": prompt}],
            max_tokens=3000, temperature=0.4,
        )
        sections = data.get("sections") if isinstance(data, dict) else None
        if not isinstance(sections, list) or not 3 <= len(sections) <= 12:
            raise ValueError("AI 生成的大纲结构不合法")
        result = {"title": data.get("title") or topic, "sections": sections, "topic": topic}
        context["outline"] = result
        context["topic"] = topic
        return {"waiting": "outline_confirmation", "result": result}

    if name == "generateDocument":
        proj, pdata = _project(run)
        topic = str(args.get("topic") or context.get("topic") or pdata.get("topic") or run.get("input_message"))
        raw_outline = args.get("outline") or (context.get("outline") or {}).get("sections") or []
        outline_text = json.dumps(raw_outline, ensure_ascii=False)
        extra = context.get("source_context") or ""
        generation_context = f"已确认的视频大纲：{outline_text}\n{extra}".strip()
        chunks: list[str] = []
        for delta in doc_gen.stream(
            topic,
            str(args.get("aspect") or context.get("aspect") or "16:9"),
            str(args.get("theme") or context.get("theme") or "商务"),
            context=generation_context,
            template=context.get("template"),
        ):
            chunks.append(delta)
        document = doc_gen.parse("".join(chunks))
        saved = project_service.save_agent_document(
            proj.id, document, expected_revision=int(pdata.get("revision") or 0), label="Agent 生成视频",
        )
        return {"result": {"project_id": proj.id, "revision": saved.revision, "document": document}}

    if name in {"editPage", "editElement"}:
        proj, pdata = _project(run)
        document = pdata.get("document") or {}
        page_id = str(args.get("pageId") or "")
        element_id = str(args.get("elementId") or "") if name == "editElement" else None
        instruction = str(args.get("instruction") or "").strip()
        if not instruction:
            raise ValueError("修改指令不能为空")
        chunks = list(doc_edit.stream(document, instruction, page_id=page_id, element_id=element_id))
        changed = doc_edit.apply(document, "".join(chunks), page_id=page_id, element_id=element_id)
        saved = project_service.save_agent_document(
            proj.id, changed,
            expected_revision=_expected(args, int(pdata.get("revision") or 0)),
            label=f"Agent 修改：{instruction[:40]}",
        )
        return {"result": {"project_id": proj.id, "revision": saved.revision, "document": changed, "pageId": page_id, "elementId": element_id}}

    if name == "addPage":
        proj, pdata = _project(run)
        document = pdata.get("document") or {}
        after = str(args.get("afterPageId") or ((document.get("pages") or [{}])[-1].get("id") or ""))
        brief = str(args.get("pageBrief") or "").strip()
        instruction = f"在页面 {after} 后添加一页，内容要求：{brief}"
        chunks = list(doc_edit.stream(document, instruction))
        changed = doc_edit.apply(document, "".join(chunks))
        saved = project_service.save_agent_document(
            proj.id, changed, expected_revision=_expected(args, int(pdata.get("revision") or 0)), label=f"Agent 添加页面：{brief[:30]}",
        )
        return {"result": {"project_id": proj.id, "revision": saved.revision, "document": changed}}

    if name in {"removePage", "reorderPages"}:
        proj, pdata = _project(run)
        document = copy.deepcopy(pdata.get("document") or {})
        pages = document.get("pages") or []
        page_id = str(args.get("pageId") or "")
        if len(pages) <= 1 and name == "removePage":
            raise ValueError("视频至少需要保留一页")
        if not any(p.get("id") == page_id for p in pages):
            raise ValueError(f"找不到页面 {page_id}")
        if name == "removePage":
            changed = apply_ops(document, [{"op": "delete_page", "pageId": page_id}])
            label = f"Agent 删除页面 {page_id}"
        else:
            after = str(args.get("afterPageId") or "")
            if after == page_id:
                raise ValueError("页面不能移动到自身之后")
            if after and not any(p.get("id") == after for p in pages):
                raise ValueError(f"找不到目标页面 {after}")
            changed = apply_ops(document, [{"op": "move_page", "pageId": page_id, "afterPageId": after}])
            label = f"Agent 调整页面 {page_id}"
        changed = validate_document(changed)
        saved = project_service.save_agent_document(
            proj.id, changed, expected_revision=_expected(args, int(pdata.get("revision") or 0)), label=label,
        )
        return {"result": {"project_id": proj.id, "revision": saved.revision, "document": changed, "pageId": page_id}}

    if name == "previewVideo":
        proj, pdata = _project(run)
        return {"result": {"project_id": proj.id, "revision": pdata.get("revision", 0), "pageId": args.get("pageId"), "command": "play"}}

    if name == "exportVideo":
        proj, _ = _project(run)
        final: dict[str, Any] = {}
        for event in export_service.render_mp4(proj.id):
            if event.get("type") == "progress":
                emit_progress(event)
            elif event.get("type") == "error":
                raise RuntimeError(event.get("message") or "导出失败")
            elif event.get("type") == "done":
                final = event
        if not final:
            raise RuntimeError("导出没有产生文件")
        return {"result": final}

    if name == "suggestImprovement":
        _, pdata = _project(run)
        suggestions = args.get("suggestions") or []
        if not suggestions:
            pages = (pdata.get("document") or {}).get("pages") or []
            suggestions = [
                {"id": "pace", "title": "优化视频节奏", "reason": f"当前共 {len(pages)} 页，可强化开头与结尾节奏", "instruction": "压缩重复内容，强化首尾页面"},
                {"id": "visual", "title": "增强视觉对比", "reason": "突出关键数字和结论能提升信息获取效率", "instruction": "强化关键数据的字号与色彩对比"},
            ]
        return {"waiting": "suggestion_decision", "result": {"suggestions": suggestions}}

    raise ValueError(f"未知工具：{name}")


def project_context(project_id: str) -> str:
    proj = project_service.get(project_id)
    if not proj or not proj.document:
        return "当前项目尚未生成视频。"
    data = project_service.to_dict(proj)
    return f"当前项目 revision={data.get('revision', 0)}。\n{document_outline(data['document'])}"
