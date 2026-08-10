"""项目管理路由：CRUD + 自动保存。"""

from fastapi import APIRouter, Depends, HTTPException

from app.api.routes.auth import current_user
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectUpdate
from app.services import project_service

router = APIRouter()


@router.post("/projects")
def create_project(req: ProjectCreate, user: User = Depends(current_user)):
    proj = project_service.create(
        title=req.title, topic=req.topic, theme=req.theme, user_id=user.id
    )
    return project_service.to_dict(proj)


@router.get("/projects")
def list_projects(user: User = Depends(current_user)):
    return [project_service.to_dict(p) for p in project_service.list_by_user(user.id)]


@router.get("/projects/mine")
def list_my_projects(user: User = Depends(current_user)):
    """当前用户的视频列表。"""
    return [project_service.to_dict(p) for p in project_service.list_by_user(user.id)]


@router.get("/projects/{project_id}")
def get_project(project_id: str, user: User = Depends(current_user)):
    proj = project_service.get(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403, detail="无权访问该项目")
    return project_service.to_dict(proj)


@router.put("/projects/{project_id}")
def update_project(project_id: str, req: ProjectUpdate, user: User = Depends(current_user)):
    current = project_service.get(project_id)
    if not current:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(current, user.id):
        raise HTTPException(status_code=403, detail="无权修改该项目")
    fields = req.model_dump(exclude_none=True)
    proj = project_service.update(project_id, **fields)
    if not proj:
        raise HTTPException(status_code=404, detail="项目不存在")
    return project_service.to_dict(proj)


@router.delete("/projects/{project_id}")
def delete_project(project_id: str, user: User = Depends(current_user)):
    current = project_service.get(project_id)
    if not current:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(current, user.id):
        raise HTTPException(status_code=403, detail="无权删除该项目")
    ok = project_service.delete(project_id)
    if not ok:
        raise HTTPException(status_code=404, detail="项目不存在")
    # 清理媒体
    import shutil
    from app.core.config import MEDIA_DIR

    d = MEDIA_DIR / project_id
    if d.exists():
        shutil.rmtree(d, ignore_errors=True)
    return {"ok": True}


@router.post("/projects/{project_id}/copy")
def copy_project(project_id: str, user: User = Depends(current_user)):
    """复制项目（我的视频里"再创作"用）。"""
    source = project_service.get(project_id)
    if not source:
        raise HTTPException(status_code=404, detail="项目不存在")
    if not project_service.is_owned_by(source, user.id):
        raise HTTPException(status_code=403, detail="无权复制该项目")
    clone = project_service.duplicate(project_id, user_id=user.id)
    if not clone:
        raise HTTPException(status_code=404, detail="项目不存在")
    return project_service.to_dict(clone)


# ---------- 版本历史 + 撤销 ----------
@router.get("/projects/{project_id}/versions")
def list_versions(project_id: str, user: User = Depends(current_user)):
    proj = project_service.get(project_id)
    if not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403 if proj else 404, detail="无权访问该项目" if proj else "项目不存在")
    return project_service.list_versions(project_id)


@router.post("/projects/{project_id}/versions/{version_id}/restore")
def restore_version(project_id: str, version_id: str, user: User = Depends(current_user)):
    proj = project_service.get(project_id)
    if not project_service.is_owned_by(proj, user.id):
        raise HTTPException(status_code=403 if proj else 404, detail="无权访问该项目" if proj else "项目不存在")
    proj = project_service.restore_version(project_id, version_id)
    if not proj:
        raise HTTPException(status_code=404, detail="版本不存在")
    return project_service.to_dict(proj)


@router.post("/projects/{project_id}/undo")
def undo(project_id: str, user: User = Depends(current_user)):
    current = project_service.get(project_id)
    if not project_service.is_owned_by(current, user.id):
        raise HTTPException(status_code=403 if current else 404, detail="无权访问该项目" if current else "项目不存在")
    proj = project_service.undo(project_id)
    if not proj:
        raise HTTPException(status_code=400, detail="没有可撤销的历史版本")
    return project_service.to_dict(proj)
