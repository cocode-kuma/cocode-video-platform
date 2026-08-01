"""项目管理路由：CRUD + 自动保存。"""

from fastapi import APIRouter, HTTPException

from app.schemas.project import ProjectCreate, ProjectUpdate
from app.services import project_service

router = APIRouter()


@router.post("/projects")
def create_project(req: ProjectCreate):
    proj = project_service.create(
        title=req.title, topic=req.topic, theme=req.theme
    )
    return project_service.to_dict(proj)


@router.get("/projects")
def list_projects():
    return [project_service.to_dict(p) for p in project_service.list_all()]


@router.get("/projects/{project_id}")
def get_project(project_id: str):
    proj = project_service.get(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="项目不存在")
    return project_service.to_dict(proj)


@router.put("/projects/{project_id}")
def update_project(project_id: str, req: ProjectUpdate):
    fields = req.model_dump(exclude_none=True)
    proj = project_service.update(project_id, **fields)
    if not proj:
        raise HTTPException(status_code=404, detail="项目不存在")
    return project_service.to_dict(proj)


@router.delete("/projects/{project_id}")
def delete_project(project_id: str):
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
