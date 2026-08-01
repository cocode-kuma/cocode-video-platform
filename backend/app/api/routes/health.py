from fastapi import APIRouter

from app.core.config import APP_NAME, APP_VERSION

router = APIRouter()


@router.get("/health")
def health():
    """健康检查：前端启动时探测后端是否可用"""
    return {"status": "ok", "app": APP_NAME, "version": APP_VERSION}
