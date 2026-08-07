"""User 服务：创建/查询用户、mock OTP 登录、当前用户解析。"""

import uuid

from app.core.database import SessionLocal
from app.models.user import User

# 未登录时共享的演示用户（保证无 token 也能正常创作）
DEMO_USER_ID = "demo-user"

# 免费版每月生成配额（演示用户与 Pro 不受限）
FREE_QUOTA = 3


def _user_dict(u: User) -> dict:
    return {
        "id": u.id,
        "phone": u.phone,
        "nickname": u.nickname,
        "avatar": u.avatar,
        "plan": u.plan,
        "quota_used": u.quota_used,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


def get(user_id: str) -> User | None:
    db = SessionLocal()
    try:
        return db.query(User).filter(User.id == user_id).first()
    finally:
        db.close()


def get_by_phone(phone: str) -> User | None:
    db = SessionLocal()
    try:
        return db.query(User).filter(User.phone == phone).first()
    finally:
        db.close()


def create(*, phone: str = "", nickname: str = "", user_id: str | None = None, plan: str = "free") -> User:
    db = SessionLocal()
    try:
        u = User(
            id=user_id or str(uuid.uuid4()),
            phone=phone,
            nickname=nickname or (f"用户{phone[-4:]}" if phone else "体验用户"),
            plan=plan,
        )
        db.add(u)
        db.commit()
        db.refresh(u)
        return u
    finally:
        db.close()


def get_or_create_demo() -> User:
    """未登录时的演示用户。"""
    u = get(DEMO_USER_ID)
    if u:
        return u
    return create(phone="", nickname="体验用户", user_id=DEMO_USER_ID, plan="free")


def get_or_create_by_phone(phone: str) -> User:
    u = get_by_phone(phone)
    if u:
        return u
    return create(phone=phone)


def set_plan(user_id: str, plan: str) -> User | None:
    db = SessionLocal()
    try:
        u = db.query(User).filter(User.id == user_id).first()
        if not u:
            return None
        u.plan = plan
        db.commit()
        db.refresh(u)
        return u
    finally:
        db.close()


def can_generate(user: User) -> bool:
    """演示用户与 Pro 不受限；免费版受 FREE_QUOTA 限制。"""
    if user.id == DEMO_USER_ID or user.plan == "pro":
        return True
    return (user.quota_used or 0) < FREE_QUOTA


def increment_quota(user_id: str) -> None:
    db = SessionLocal()
    try:
        u = db.query(User).filter(User.id == user_id).first()
        if u:
            u.quota_used = (u.quota_used or 0) + 1
            db.commit()
    finally:
        db.close()
