"""V2 director agent tools."""

import json
from collections.abc import Callable

from app.ai import doc_edit, doc_gen
from app.ai.client import llm_chat_json
from app.ai.director_schema import outline as director_outline, validate_director_document
from app.services import hyperframes_tasks, project_service
from app.services.hyperframes_compiler import compile_project
from app.services.hyperframes_effects import EFFECT_CATALOG

Progress = Callable[[dict], None]


def _project(run):
    proj = project_service.get(run.get("project_id") or "")
    if not proj: raise ValueError("项目不存在")
    if not project_service.is_owned_by(proj, run.get("user_id", "")): raise PermissionError("无权操作该项目")
    return proj, project_service.to_dict(proj)


def execute(name, args, run, context, emit_progress: Progress):
    if name == "listHyperFramesEffects": return {"result": EFFECT_CATALOG}
    if name == "askUser": return {"waiting": "user_input", "result": {"question": str(args.get("question") or ""), "options": args.get("options") or []}}
    if name == "generateStoryPlan":
        topic = str(args.get("topic") or context.get("topic") or run.get("input_message") or "")
        prompt = f'''只输出 JSON：{{"title":"","coreThesis":"","hook":"","arc":[{{"id":"beat-1","kind":"hook","summary":"","emotion":"","narrationIntent":"","emphasisWords":[]}}],"visualMotif":"","audioMood":""}}。主题：{topic}；受众：{args.get('audience') or '大众'}；时长：{args.get('duration') or '45秒'}；风格：{args.get('style') or context.get('theme') or '编辑电影感'}。设计完整叙事弧、自然旁白意图和情绪节奏，不要页面。'''
        story = llm_chat_json([{"role": "system", "content": "你是短片编剧，只输出合法 JSON。"}, {"role": "user", "content": prompt}], max_tokens=5000, temperature=.45)
        if not isinstance(story.get("arc"), list) or len(story["arc"]) < 3: raise ValueError("故事方案结构不完整")
        context.update({"story": story, "topic": topic})
        return {"waiting": "outline_confirmation", "result": story}
    if name == "generateDirectorDocument":
        proj, pdata = _project(run)
        topic = str(args.get("topic") or context.get("topic") or pdata.get("topic") or run.get("input_message"))
        story = args.get("story") or context.get("story") or {}
        chunks = list(doc_gen.stream(topic, str(args.get("aspect") or context.get("aspect") or "16:9"), str(args.get("theme") or context.get("theme") or "商务"), context=json.dumps(story, ensure_ascii=False)))
        document = doc_gen.parse("".join(chunks))
        saved = project_service.save_agent_document(proj.id, document, expected_revision=int(pdata.get("revision") or 0), label="V2 导演生成")
        compiled = compile_project(proj.id, document)
        return {"result": {"project_id": proj.id, "revision": saved.revision, "document": document, "compile": compiled}}
    if name in {"editScene", "editShot"}:
        proj, pdata = _project(run); document = pdata.get("document") or {}
        scene_id, shot_id = str(args.get("sceneId") or ""), str(args.get("shotId") or "") or None
        instruction = str(args.get("instruction") or "").strip()
        raw = "".join(doc_edit.stream(document, instruction, scene_id=scene_id, shot_id=shot_id))
        changed = doc_edit.apply(document, raw, scene_id=scene_id, shot_id=shot_id)
        current = int(pdata.get("revision") or 0); expected = int(args.get("expectedRevision")) if args.get("expectedRevision") is not None else current
        saved = project_service.save_agent_document(proj.id, changed, expected_revision=expected, label=f"V2 导演修改：{instruction[:35]}")
        affected = doc_edit.affected_scene_ids(raw) or {scene_id}
        compiled = compile_project(proj.id, changed, affected_scene_ids=affected)
        return {"result": {"project_id": proj.id, "revision": saved.revision, "document": changed, "sceneId": scene_id, "shotId": shot_id, "compile": compiled}}
    if name == "compileHyperFrames":
        proj, pdata = _project(run); affected = set(args.get("affectedSceneIds") or []) or None
        return {"result": compile_project(proj.id, pdata.get("document") or {}, affected_scene_ids=affected)}
    if name == "previewHyperFrames":
        proj, pdata = _project(run); compile_project(proj.id, pdata.get("document") or {})
        return {"result": {**hyperframes_tasks.start_preview(proj.id), "project_id": proj.id, "sceneId": args.get("sceneId"), "shotId": args.get("shotId"), "command": "play"}}
    if name == "qualityCheck":
        proj, pdata = _project(run); report = hyperframes_tasks.run_quality_gate(proj.id, pdata.get("document") or {}, draft_render=bool(args.get("draftRender")))
        return {"result": report}
    if name == "renderVideo":
        proj, _ = _project(run); return {"result": hyperframes_tasks.create_render(proj.id, str(args.get("quality") or "standard"))}
    if name == "cancelRender": return {"result": hyperframes_tasks.cancel(str(args.get("taskId") or ""))}
    if name == "migrateV1Project":
        proj, pdata = _project(run); doc = validate_director_document(pdata.get("document") or {})
        saved = project_service.save_agent_document(proj.id, doc, expected_revision=int(pdata.get("revision") or 0), label="显式迁移 V1 → V2")
        return {"result": {"project_id": proj.id, "revision": saved.revision, "document": doc, "migration": doc.get("migration"), "compile": compile_project(proj.id, doc)}}
    raise ValueError(f"未知工具：{name}")


def project_context(project_id):
    proj = project_service.get(project_id)
    if not proj or not proj.document: return "当前项目尚未生成 DirectorDocument V2。"
    data = project_service.to_dict(proj)
    return f"当前项目 revision={data.get('revision', 0)}。\n{director_outline(data['document'])}"
