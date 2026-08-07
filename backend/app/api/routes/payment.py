"""支付路由（V1.0 脚手架 + 开发 mock）。

真实支付（微信/支付宝）后续接入；当前 mock：下单即升级为 Pro，返回假订单号。
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.routes.auth import current_user
from app.models.user import User
from app.services import user_service

router = APIRouter()

from app.services.user_service import FREE_QUOTA  # noqa: E402

PLANS = [
    {
        "id": "free",
        "name": "免费版",
        "price": 0,
        "quota": FREE_QUOTA,
        "features": ["720p 导出（带水印）", f"每月 {FREE_QUOTA} 次生成", "基础模板", "9 种音色"],
    },
    {
        "id": "pro",
        "name": "Pro 会员",
        "price": 39,
        "quota": -1,
        "features": ["1080p 无水印导出", "无限生成", "全部模板", "15 种音色", "双语字幕", "优先渲染"],
    },
]


class CheckoutRequest(BaseModel):
    plan: str = "pro"


@router.get("/payment/plans")
def plans():
    return PLANS


@router.post("/payment/checkout")
def checkout(req: CheckoutRequest, user: User = Depends(current_user)):
    """mock 下单：直接升级套餐，返回假订单。"""
    if req.plan not in ("pro",):
        raise HTTPException(status_code=400, detail="仅支持升级 Pro")
    if user.id == user_service.DEMO_USER_ID:
        raise HTTPException(status_code=400, detail="请先登录后再升级会员")
    updated = user_service.set_plan(user.id, "pro")
    if not updated:
        raise HTTPException(status_code=404, detail="用户不存在")
    # mock 订单号
    order = f"MOCK{updated.id[:8].upper()}"
    return {
        "ok": True,
        "order_id": order,
        "plan": "pro",
        "message": f"支付成功（mock），订单号 {order}，已升级为 Pro 会员",
        "user": user_service._user_dict(updated),
    }


@router.post("/payment/callback")
def callback():
    """支付回调占位（mock 已在 checkout 直接完成）。"""
    return {"ok": True, "message": "mock 模式无需回调"}
