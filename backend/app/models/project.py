"""Project 数据模型：一个视频工程。

V1.0：主数据为 `document`（ProjectDocument JSON），取代旧的 script+html。
"""

from datetime import datetime

from sqlalchemy import DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), default="未命名视频")
    topic: Mapped[str] = mapped_column(Text, default="")
    theme: Mapped[str] = mapped_column(String(50), default="商务")

    # 脚本 JSON（pages 列表）—— V1.0 仅旧项目残留，新流程不用
    script: Mapped[str] = mapped_column(Text, default="")
    # 完整 HTML 视频源码 —— V1.0 已废弃，保留列不删
    html: Mapped[str] = mapped_column(Text, default="")

    # V1.0 主数据：ProjectDocument JSON（内容+样式+动画+配音+字幕，结构写死）
    document: Mapped[str] = mapped_column(Text, default="")

    # 配音设置
    voice: Mapped[str] = mapped_column(String(50), default="mimo_default")
    speed: Mapped[float] = mapped_column(Float, default=0.92)
    # 是否已生成配音
    has_tts: Mapped[bool] = mapped_column(default=False)

    # 字幕样式 JSON：{font,color,size,position,enabled}
    subtitle_style: Mapped[str] = mapped_column(Text, default="")

    # 生成状态：idle / generating_doc / generating_edit / error
    status: Mapped[str] = mapped_column(String(32), default="idle")
    # 聊天记录 JSON（仅持久化 kind!=status 的消息）
    messages: Mapped[str] = mapped_column(Text, default="")

    # 用户与付费（P11/P12，脚手架先用）
    user_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    plan: Mapped[str] = mapped_column(String(16), default="free")  # free | pro
    quota_used: Mapped[int] = mapped_column(default=0)
    # V1.5：文档乐观锁版本；每次 Agent 文档变更递增
    revision: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class ProjectVersion(Base):
    """版本历史快照：每次生成/修改后保存一份，支持回溯与撤销。"""

    __tablename__ = "project_versions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    project_id: Mapped[str] = mapped_column(String(36), index=True)
    document: Mapped[str] = mapped_column(Text, default="")
    messages: Mapped[str] = mapped_column(Text, default="")
    label: Mapped[str] = mapped_column(String(100), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

