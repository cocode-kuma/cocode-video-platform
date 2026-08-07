"""认证路由（V1.0 脚手架 + 开发 mock）。

- 手机号 + mock OTP（固定 8888，返回给前端演示）
- 微信扫码：占位，未接入
- /auth/me：返回当前用户（无 token 则返回演示用户）
"""

from fastapi import APIRouter, Depends, Header, HTTPException

from app.core import security
from app.models.user import User
from app.services import user_service

router = APIRouter()

# mock 验证码（开发演示用）
_MOCK_OTP = "8888"


def current_user(authorization: str | None = Header(default=None)) -> User:
    """从 Authorization: Bearer <token> 解析用户；无/失效则返回演示用户。"""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        payload = security.decode_token(token)
        if payload and payload.get("uid"):
            u = user_service.get(payload["uid"])
            if u:
                return u
    return user_service.get_or_create_demo()


@router.get("/auth/me")
def me(user: User = Depends(current_user)):
    return user_service._user_dict(user)


@router.post("/auth/otp/send")
def otp_send(phone: str):
    """发送验证码（mock：固定 8888，直接返回供演示）。"""
    if not phone or len(phone) < 6:
        raise HTTPException(status_code=400, detail="请输入有效手机号")
    return {"ok": True, "code": _MOCK_OTP, "message": f"开发模式：验证码为 {_MOCK_OTP}"}


@router.post("/auth/otp/login")
def otp_login(phone: str, code: str):
    if code != _MOCK_OTP:
        raise HTTPException(status_code=400, detail="验证码错误")
    u = user_service.get_or_create_by_phone(phone)
    token = security.create_token(u.id)
    return {"token": token, "user": user_service._user_dict(u)}


@router.get("/auth/wechat/qrcode")
def wechat_qrcode():
    """微信扫码占位：返回提示，未真正接入。"""
    return {"url": "", "message": "微信扫码登录即将上线，敬请期待"}


@router.post("/auth/wechat/callback")
def wechat_callback():
    """微信回调占位。"""
    raise HTTPException(status_code=501, detail="微信登录未接入")
