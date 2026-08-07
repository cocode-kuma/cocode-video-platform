"""轻量签名 token（HMAC-SHA256，非标准 JWT）。

V1.0 用户系统脚手架用，避免引入 python-jose/PyJWT 依赖。
结构：base64url(payload).hex hmac_sha256(secret, body)。
"""

import base64
import hashlib
import hmac
import json
import os
import time

SECRET = os.getenv("AUTH_SECRET", "kuma-dev-secret-change-me")


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _ub64(s: str) -> bytes:
    pad = "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode(s + pad)


def create_token(user_id: str, expires_days: int = 30) -> str:
    payload = {"uid": user_id, "exp": int(time.time()) + expires_days * 86400}
    body = _b64(json.dumps(payload, separators=(",", ":")).encode())
    sig = hmac.new(SECRET.encode(), body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"


def decode_token(token: str) -> dict | None:
    try:
        body, sig = token.split(".", 1)
        expect = hmac.new(SECRET.encode(), body.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expect):
            return None
        payload = json.loads(_ub64(body))
        if payload.get("exp", 0) < time.time():
            return None
        return payload
    except Exception:
        return None
