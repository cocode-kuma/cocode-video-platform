"""Project 相关的请求/响应 schema。"""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    title: str = "未命名视频"
    topic: str = ""
    theme: str = "商务"


class SubtitleStyle(BaseModel):
    enabled: bool = True
    font: str = "sans-serif"
    color: str = "#FFFFFF"
    size: int = 28
    position: str = "bottom"  # bottom / center / top
    background: str = "rgba(0,0,0,0.45)"
    dual: bool = False  # 双语字幕：主/副两行


class ProjectUpdate(BaseModel):
    title: str | None = None
    topic: str | None = None
    theme: str | None = None
    script: Any | None = None  # dict 或 JSON 字符串
    html: str | None = None
    document: Any | None = None  # DirectorDocument Schema V2
    voice: str | None = None
    speed: float | None = None
    has_tts: bool | None = None
    subtitle_style: SubtitleStyle | None = None
    messages: Any | None = None  # 聊天记录列表
    user_id: str | None = None
    plan: str | None = None
    quota_used: int | None = None


class PageUpdate(BaseModel):
    """剪辑：删页/调序/复制。"""

    action: str  # delete | move | duplicate
    index: int
    target: int | None = None  # move 的目标位置


class ProjectSummary(BaseModel):
    id: str
    title: str
    topic: str
    theme: str
    has_tts: bool
    created_at: datetime
    updated_at: datetime


class ProjectOut(BaseModel):
    id: str
    title: str
    topic: str
    theme: str
    script: Any
    html: str
    document: Any
    voice: str
    speed: float
    has_tts: bool
    subtitle_style: Any
    status: str
    messages: Any
    user_id: str
    plan: str
    quota_used: int
    revision: int
    created_at: datetime
    updated_at: datetime


class DocRequest(BaseModel):
    """V2.0：生成完整 DirectorDocument。"""
    topic: str
    aspect: str = "16:9"
    theme: str = "商务"
    context: str | None = None  # 文章/文档转视频时传入正文
    template: str | None = None  # 场景模板风格指引（可含配色变体）
    use_pro: bool = False
    project_id: str | None = None


class DocEditRequest(BaseModel):
    """V2.0：按场景/镜头增量修改；V1 定位字段仅供旧客户端迁移。"""
    project_id: str
    instruction: str
    page_id: str | None = None
    element_id: str | None = None
    scene_id: str | None = None
    shot_id: str | None = None
    use_pro: bool = False


class EditAndCompileRequest(BaseModel):
    """AI rewrite + incremental HyperFrames compile transaction."""
    instruction: str = Field(min_length=1, max_length=4000)
    scene_id: str | None = None
    shot_id: str | None = None
    expected_revision: int = Field(ge=0)
    use_pro: bool = False
    quality_mode: str = Field(default="semantic", pattern="^(semantic|full)$")


class TtsRequest(BaseModel):
    project_id: str
    voice: str = "mimo_default"
    speed: float = 0.92


class ExportRequest(BaseModel):
    project_id: str
    fmt: str = "mp4"  # mp4 | html
    subtitle: bool = True
    quality: str = "standard"
