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


class ProjectUpdate(BaseModel):
    title: str | None = None
    topic: str | None = None
    theme: str | None = None
    script: Any | None = None  # dict 或 JSON 字符串
    html: str | None = None
    voice: str | None = None
    speed: float | None = None
    has_tts: bool | None = None
    subtitle_style: SubtitleStyle | None = None
    messages: Any | None = None  # 聊天记录列表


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
    voice: str
    speed: float
    has_tts: bool
    subtitle_style: Any
    status: str
    messages: Any
    created_at: datetime
    updated_at: datetime


class ScriptRequest(BaseModel):
    topic: str
    feedback: str | None = None
    theme: str = "商务"
    use_pro: bool = False
    project_id: str | None = None  # 修订已有脚本时传入


class HtmlRequest(BaseModel):
    script: Any
    theme: str = "商务"
    use_pro: bool = False
    project_id: str | None = None


class EditRequest(BaseModel):
    html: str
    instruction: str
    selector: str | None = None
    element_html: str | None = None
    use_pro: bool = False
    project_id: str | None = None


class TtsRequest(BaseModel):
    project_id: str
    voice: str = "mimo_default"
    speed: float = 1.0


class ExportRequest(BaseModel):
    project_id: str
    fmt: str = "mp4"  # mp4 | html
    subtitle: bool = True
