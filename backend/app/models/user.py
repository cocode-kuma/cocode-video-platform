"""User 数据模型：V1.0 用户系统脚手架（开发 mock）。

真实登录/支付后续接入；当前用手机号 + mock OTP 演示。
"""

from datetime import datetime

from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    phone: Mapped[str] = mapped_column(String(32), default="", index=True)
    nickname: Mapped[str] = mapped_column(String(64), default="")
    avatar: Mapped[str] = mapped_column(String(256), default="")
    # free | pro
    plan: Mapped[str] = mapped_column(String(16), default="free")
    quota_used: Mapped[int] = mapped_column(Integer, default=0)
    # 微信 openid（占位，未接入）
    wx_openid: Mapped[str] = mapped_column(String(64), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
