"""文章转视频：URL 抓取正文，作为 doc 生成的 context。"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services import fetch_service

router = APIRouter()


class FetchRequest(BaseModel):
    url: str


@router.post("/article/fetch")
def fetch(req: FetchRequest):
    """抓取 URL 正文，返回 {title, text, chars} 供前端预览后转视频。"""
    url = (req.url or "").strip()
    if not url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="请输入 http(s) 链接")
    try:
        return fetch_service.fetch_article(url)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"抓取失败：{e}")
