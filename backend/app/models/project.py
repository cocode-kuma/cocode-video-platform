"""Project 数据模型：一个视频工程。"""

from datetime import datetime

from sqlalchemy import DateTime, Float, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), default="未命名视频")
    topic: Mapped[str] = mapped_column(Text, default="")
    theme: Mapped[str] = mapped_column(String(50), default="商务")

    # 脚本 JSON（pages 列表）
    script: Mapped[str] = mapped_column(Text, default="")
    # 完整 HTML 视频源码
    html: Mapped[str] = mapped_column(Text, default="")

    # 配音设置
    voice: Mapped[str] = mapped_column(String(50), default="mimo_default")
    speed: Mapped[float] = mapped_column(Float, default=1.0)
    # 是否已生成配音
    has_tts: Mapped[bool] = mapped_column(default=False)

    # 字幕样式 JSON：{font,color,size,position,enabled}
    subtitle_style: Mapped[str] = mapped_column(Text, default="")

    # 生成状态：idle / generating_script / generating_html / generating_edit / error
    status: Mapped[str] = mapped_column(String(32), default="idle")
    # 聊天记录 JSON（仅持久化 kind!=status 的消息）
    messages: Mapped[str] = mapped_column(Text, default="")

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )
