"""HyperFrames V2 compile, preview, quality and render APIs."""

import io
import json
import re
import zipfile
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response

from app.ai import doc_edit
from app.ai.director_schema import validate_director_document
from app.api.routes.auth import current_user
from app.models.user import User
from app.schemas.project import EditAndCompileRequest
from app.services import hyperframes_tasks, project_service
from app.services.hyperframes_compiler import compile_project, project_dir, require_ai_authored_scenes
from app.services.hyperframes_effects import EFFECT_CATALOG

router = APIRouter()
_ASSET_EXTENSIONS = {"music": {".mp3", ".wav", ".m4a", ".aac", ".ogg"}, "image": {".png", ".jpg", ".jpeg", ".webp", ".svg"}}
_ASSET_LIMITS = {"music": 80 * 1024 * 1024, "image": 20 * 1024 * 1024}


@router.get("/hyperframes/effects/catalog")
def effects_catalog(user: User = Depends(current_user)):
    """Public-to-authenticated capability catalog used by the editor and AI director."""
    return EFFECT_CATALOG


def _owned(project_id: str, user: User):
    proj = project_service.get(project_id)
    if not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403 if proj else 404, detail="无权访问该项目" if proj else "项目不存在")
    return proj


@router.post("/hyperframes/{project_id}/compile")
def compile_hyperframes(project_id: str, affected_scene_ids: list[str] | None = None, user: User = Depends(current_user)):
    proj = _owned(project_id, user); data = project_service.to_dict(proj)
    if not data.get("document"): raise HTTPException(status_code=400, detail="项目无导演文档")
    require_ai_authored_scenes(data["document"])
    return compile_project(project_id, data["document"], affected_scene_ids=set(affected_scene_ids or []) or None)


@router.post("/hyperframes/{project_id}/edit-and-compile")
def edit_and_compile(project_id: str, body: EditAndCompileRequest, user: User = Depends(current_user)):
    """Rewrite affected AI scene sources, incrementally compile and publish one preview revision."""
    proj = _owned(project_id, user)
    data = project_service.to_dict(proj)
    document = data.get("document") or {}
    if document.get("version") != 2:
        raise HTTPException(status_code=409, detail="请先显式迁移旧项目到 DirectorDocument V2")
    current_revision = int(data.get("revision") or 0)
    if current_revision != body.expected_revision:
        raise HTTPException(status_code=409, detail=f"项目已更新（当前 revision={current_revision}），请刷新后重试")

    project_service.set_status(project_id, "generating_edit")
    candidate_compiled = False
    try:
        raw = "".join(doc_edit.stream(
            document, body.instruction, scene_id=body.scene_id,
            shot_id=body.shot_id, use_pro=body.use_pro,
        ))
        changed = validate_director_document(doc_edit.apply(
            document, raw, scene_id=body.scene_id, shot_id=body.shot_id,
        ))
        affected = doc_edit.affected_scene_ids(raw)
        if not affected:
            affected = {body.scene_id} if body.scene_id else {scene["id"] for scene in changed["scenes"]}
        affected &= {scene["id"] for scene in changed["scenes"]}
        if not affected:
            raise ValueError("AI 未返回可增量编译的场景")

        semantic = hyperframes_tasks.quality_analysis(changed)
        errors = [issue["message"] for issue in semantic["issues"] if issue["severity"] == "error"]
        if errors:
            raise ValueError("导演语义质量门禁未通过：" + "；".join(errors))
        candidate_compiled = True
        compiled = compile_project(project_id, changed, affected_scene_ids=affected)
        quality = (
            hyperframes_tasks.run_quality_gate(project_id, changed, draft_render=False)
            if body.quality_mode == "full"
            else {"passed": True, "stages": {"semantic": semantic}}
        )
        if not quality["passed"]:
            raise ValueError("HyperFrames 完整质量门禁未通过，修改未发布")

        saved = project_service.save_agent_document(
            project_id, changed, expected_revision=body.expected_revision,
            label=f"AI 编辑并增量编译：{body.instruction[:40]}",
        )
        saved_data = project_service.to_dict(saved)
        revision = int(saved_data.get("revision") or 0)
        project_service.set_status(project_id, "idle")
        return {
            "project_id": project_id, "revision": revision,
            "document": saved_data["document"],
            "affectedSceneIds": sorted(affected), "compile": compiled,
            "quality": quality,
            "preview": {
                "url": f"/api/hyperframes/{project_id}/hyperframes/index.html?revision={revision}&hash={compiled['compilationHash']}",
                "compilationHash": compiled["compilationHash"],
            },
        }
    except ValueError as exc:
        latest = project_service.get(project_id)
        conflicted = bool(latest and int(latest.revision or 0) != body.expected_revision)
        if candidate_compiled:
            restore_document = project_service.to_dict(latest)["document"] if conflicted else document
            compile_project(project_id, restore_document)
        project_service.set_status(project_id, "error")
        status = 409 if conflicted else 422
        raise HTTPException(status_code=status, detail=str(exc)) from exc
    except Exception:
        if candidate_compiled:
            compile_project(project_id, document)
        project_service.set_status(project_id, "error")
        raise


@router.get("/hyperframes/{project_id}/assets")
def list_assets(project_id: str, user: User = Depends(current_user)):
    _owned(project_id, user)
    upload_dir = project_dir(project_id).parent / "uploads"
    return [{"name": path.name, "assetPath": f"uploads/{path.name}", "bytes": path.stat().st_size, "kind": "music" if path.suffix.lower() in _ASSET_EXTENSIONS["music"] else "image"} for path in sorted(upload_dir.glob("*")) if path.is_file()]


@router.put("/hyperframes/{project_id}/assets")
async def upload_asset(project_id: str, request: Request, kind: str, filename: str, user: User = Depends(current_user)):
    proj = _owned(project_id, user)
    if kind not in _ASSET_EXTENSIONS: raise HTTPException(status_code=400, detail="资源类型必须是 music 或 image")
    safe_name = re.sub(r"[^a-zA-Z0-9._-]+", "-", Path(filename).name).strip(".-")
    suffix = Path(safe_name).suffix.lower()
    if not safe_name or suffix not in _ASSET_EXTENSIONS[kind]: raise HTTPException(status_code=400, detail="资源文件类型不受支持")
    body = await request.body()
    if not body or len(body) > _ASSET_LIMITS[kind]: raise HTTPException(status_code=413, detail="资源为空或超过大小限制")
    upload_dir = project_dir(project_id).parent / "uploads"; upload_dir.mkdir(parents=True, exist_ok=True)
    destination = upload_dir / safe_name
    destination.write_bytes(body)
    data = project_service.to_dict(proj); document = data.get("document") or {}
    if kind == "music" and document.get("version") == 2:
        document["audioPlan"]["music"].update({"enabled": True, "assetPath": f"uploads/{safe_name}"})
        saved = project_service.save_agent_document(project_id, document, expected_revision=int(data.get("revision") or 0), label="更新 HyperFrames 配乐")
        data = project_service.to_dict(saved)
        compile_project(project_id, data["document"])
    return {"name": safe_name, "assetPath": f"uploads/{safe_name}", "kind": kind, "bytes": len(body), "project": data}


@router.delete("/hyperframes/{project_id}/assets/{filename}")
def delete_asset(project_id: str, filename: str, user: User = Depends(current_user)):
    proj = _owned(project_id, user); data = project_service.to_dict(proj); document = data.get("document") or {}
    safe_name = Path(filename).name
    relative = f"uploads/{safe_name}"
    used = document.get("audioPlan", {}).get("music", {}).get("assetPath") == relative or any(target.get("assetPath") == relative for scene in document.get("scenes", []) for target in scene.get("targets", []))
    if used: raise HTTPException(status_code=409, detail="资源正在被导演文档使用，请先解除引用")
    path = project_dir(project_id).parent / "uploads" / safe_name
    if not path.is_file(): raise HTTPException(status_code=404, detail="资源不存在")
    path.unlink()
    return {"ok": True}


@router.patch("/hyperframes/{project_id}/audio-plan")
def update_audio_plan(project_id: str, music_enabled: bool | None = None, music_volume: float | None = None, duck_under_narration: bool | None = None, watermark: bool | None = None, user: User = Depends(current_user)):
    proj = _owned(project_id, user); data = project_service.to_dict(proj); document = data.get("document") or {}
    if document.get("version") != 2: raise HTTPException(status_code=409, detail="请先显式迁移旧项目")
    music = document["audioPlan"]["music"]
    if music_enabled is not None:
        if music_enabled and not music.get("assetPath"): raise HTTPException(status_code=400, detail="请先上传配乐")
        music["enabled"] = music_enabled
    if music_volume is not None: music["volume"] = max(0.0, min(1.0, music_volume))
    if duck_under_narration is not None: music["duckUnderNarration"] = duck_under_narration
    if watermark is not None: document["audioPlan"]["watermark"] = watermark
    saved = project_service.save_agent_document(project_id, document, expected_revision=int(data.get("revision") or 0), label="更新 HyperFrames 音频计划")
    compiled = compile_project(project_id, project_service.to_dict(saved)["document"])
    return {"project": project_service.to_dict(saved), "compile": compiled}


@router.post("/hyperframes/{project_id}/preview")
def preview(project_id: str, user: User = Depends(current_user)):
    proj = _owned(project_id, user); compile_project(project_id, project_service.to_dict(proj)["document"])
    return hyperframes_tasks.start_preview(project_id)


@router.delete("/hyperframes/{project_id}/preview")
def stop_preview(project_id: str, user: User = Depends(current_user)):
    _owned(project_id, user); return hyperframes_tasks.stop_preview(project_id)


@router.post("/hyperframes/{project_id}/quality")
def quality(project_id: str, draft_render: bool = False, user: User = Depends(current_user)):
    proj = _owned(project_id, user); data = project_service.to_dict(proj)
    compile_project(project_id, data["document"])
    return hyperframes_tasks.run_quality_gate(project_id, data["document"], draft_render=draft_render)


@router.post("/hyperframes/{project_id}/renders")
def create_render(project_id: str, quality: str = "standard", user: User = Depends(current_user)):
    proj = _owned(project_id, user); compile_project(project_id, project_service.to_dict(proj)["document"])
    try: return hyperframes_tasks.create_render(project_id, quality)
    except ValueError as exc: raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/hyperframes/{project_id}/renders")
def render_history(project_id: str, user: User = Depends(current_user)):
    _owned(project_id, user); return hyperframes_tasks.list_tasks(project_id)


@router.get("/hyperframes/tasks/{task_id}")
def render_status(task_id: str, user: User = Depends(current_user)):
    try: task = hyperframes_tasks.task_dict(task_id)
    except KeyError as exc: raise HTTPException(status_code=404, detail="渲染任务不存在") from exc
    _owned(task["projectId"], user); return task


@router.delete("/hyperframes/tasks/{task_id}")
def cancel_render(task_id: str, user: User = Depends(current_user)):
    try: task = hyperframes_tasks.task_dict(task_id)
    except KeyError as exc: raise HTTPException(status_code=404, detail="渲染任务不存在") from exc
    _owned(task["projectId"], user); return hyperframes_tasks.cancel(task_id)


@router.get("/export/source/{project_id}")
def export_source(project_id: str, user: User = Depends(current_user)):
    proj = _owned(project_id, user); compile_project(project_id, project_service.to_dict(proj)["document"])
    root = project_dir(project_id); buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in root.rglob("*"):
            if path.is_file() and "renders" not in path.parts and "logs" not in path.parts and "tasks" not in path.parts:
                archive.write(path, path.relative_to(root))
    return Response(buffer.getvalue(), media_type="application/zip", headers={"Content-Disposition": 'attachment; filename="hyperframes-source.zip"'})
