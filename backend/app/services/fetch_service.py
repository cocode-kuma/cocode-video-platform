"""文章抓取：从 URL 提取正文文本，用于「文章/链接转视频」。

使用 stdlib html.parser 做轻量正文抽取（去脚本/样式），不依赖第三方 readability 库。
"""

import re
from html.parser import HTMLParser

import httpx

_SKIP_TAGS = {"script", "style", "noscript", "svg", "template"}
_BLOCK_TAGS = {"p", "div", "br", "li", "h1", "h2", "h3", "h4", "h5", "tr", "section", "article"}


class _TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.title = ""
        self._skip = 0
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        if tag in _SKIP_TAGS:
            self._skip += 1
        if tag == "title":
            self._in_title = True
        if tag in _BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in _SKIP_TAGS:
            self._skip = max(0, self._skip - 1)
        if tag == "title":
            self._in_title = False
        if tag in _BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data):
        if self._in_title:
            self.title += data
            return
        if self._skip == 0:
            self.parts.append(data)

    def text(self) -> str:
        raw = "".join(self.parts)
        # 折叠空白但保留段落换行
        lines = [re.sub(r"\s+", " ", ln).strip() for ln in raw.split("\n")]
        lines = [ln for ln in lines if ln]
        return "\n".join(lines)


_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"


def fetch_article(url: str, max_chars: int = 6000) -> dict:
    """抓取 URL 并提取正文。返回 {title, text, chars}。"""
    with httpx.Client(timeout=15.0, follow_redirects=True, headers={"User-Agent": _UA}) as client:
        resp = client.get(url)
        resp.raise_for_status()
        ctype = resp.headers.get("content-type", "")
        body = resp.text

    # 非 HTML（纯文本 / markdown）直接返回
    if "html" not in ctype and re.search(r"\.(txt|md|markdown)(\?|$)", url, re.I):
        text = body.strip()[:max_chars]
        return {"title": url.rsplit("/", 1)[-1][:80] or url, "text": text, "chars": len(text)}

    ext = _TextExtractor()
    ext.feed(body)
    title = ext.title.strip() or url.rsplit("/", 1)[-1] or url
    text = ext.text()[:max_chars]
    return {"title": title[:120], "text": text, "chars": len(text)}
