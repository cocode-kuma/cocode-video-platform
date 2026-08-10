"""安全下载外链图片，并为 Remotion 导出转成稳定 data URL。"""

import base64
import copy
import hashlib
import ipaddress
import socket
from pathlib import Path
from urllib.parse import urljoin, urlparse

import httpx

from app.core.config import MEDIA_DIR

MAX_IMAGE_BYTES = 10 * 1024 * 1024
ALLOWED_MIME = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}


def validate_remote_url(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError("图片只支持 http/https URL")
    if parsed.username or parsed.password:
        raise ValueError("图片 URL 不允许包含账号信息")
    try:
        addresses = [ipaddress.ip_address(parsed.hostname)]
    except ValueError:
        try:
            addresses = [ipaddress.ip_address(item[4][0]) for item in socket.getaddrinfo(parsed.hostname, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)]
        except socket.gaierror as exc:
            raise ValueError("图片域名无法解析") from exc
    for address in addresses:
        if address.is_private or address.is_loopback or address.is_link_local or address.is_multicast or address.is_reserved or address.is_unspecified:
            raise ValueError("图片 URL 不允许访问本机或私网地址")
    return url


def fetch_image(url: str, project_id: str) -> tuple[bytes, str, Path]:
    current = validate_remote_url(url)
    with httpx.Client(timeout=httpx.Timeout(10.0), follow_redirects=False) as client:
        for _ in range(4):
            with client.stream("GET", current, headers={"User-Agent": "CocodeVideo/1.5", "Accept": "image/*"}) as response:
                if response.status_code in {301, 302, 303, 307, 308}:
                    location = response.headers.get("location")
                    if not location:
                        raise ValueError("图片重定向缺少地址")
                    current = validate_remote_url(urljoin(current, location))
                    continue
                if response.status_code != 200:
                    raise ValueError(f"图片下载失败：HTTP {response.status_code}")
                mime = response.headers.get("content-type", "").split(";", 1)[0].lower()
                if mime not in ALLOWED_MIME:
                    raise ValueError("URL 返回的内容不是支持的图片格式")
                declared = int(response.headers.get("content-length") or 0)
                if declared > MAX_IMAGE_BYTES:
                    raise ValueError("图片超过 10 MB 限制")
                chunks: list[bytes] = []
                size = 0
                for chunk in response.iter_bytes():
                    size += len(chunk)
                    if size > MAX_IMAGE_BYTES:
                        raise ValueError("图片超过 10 MB 限制")
                    chunks.append(chunk)
                content = b"".join(chunks)
                digest = hashlib.sha256(content).hexdigest()[:20]
                directory = MEDIA_DIR / project_id / "assets"
                directory.mkdir(parents=True, exist_ok=True)
                path = directory / f"{digest}.{ALLOWED_MIME[mime]}"
                if not path.exists():
                    path.write_bytes(content)
                return content, mime, path
        raise ValueError("图片重定向次数过多")


def materialize_external_images(document: dict, project_id: str) -> dict:
    """下载所有 ImageDisplay 外链；失败时清空 src，让组件显示 SVG+渐变降级。"""
    result = copy.deepcopy(document)
    cache: dict[str, str] = {}
    for page in result.get("pages") or []:
        for element in page.get("elements") or []:
            if element.get("type") != "ImageDisplay":
                continue
            props = element.setdefault("props", {})
            source = str(props.get("src") or "").strip()
            if not source:
                continue
            try:
                if source not in cache:
                    content, mime, _ = fetch_image(source, project_id)
                    cache[source] = f"data:{mime};base64,{base64.b64encode(content).decode('ascii')}"
                props["src"] = cache[source]
            except (ValueError, httpx.HTTPError, OSError):
                props["src"] = ""
                props["assetError"] = True
    return result
