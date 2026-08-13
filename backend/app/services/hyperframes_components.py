"""HyperFrames-native renderers for every V1 component kind.

They render static hero frames. Motion belongs exclusively to the shot engine.
"""
from __future__ import annotations

import html
from typing import Any

COMPONENT_KINDS = {
    "BigTitle","BulletList","Quote","TextCard","IconHeader","NumberedList","Callout",
    "StatNumber","BarChart","LineChart","PieChart","ProgressBar","ProgressRing","ComparisonTable",
    "IconCards","ImageDisplay","Timeline","CarouselCards","FeatureGrid","TagCloud",
    "TwoColumn","FullBleedBg","CardGrid","Dashboard","Divider",
    "AnimatedScene","ParticleField","TextReveal","WaveBackground",
}

def e(value: Any) -> str: return html.escape(str(value or ""), quote=True)
def text(content: dict) -> str: return e(content.get("text") or content.get("title") or content.get("value") or "")
def items(content: dict, key="items") -> list: return content.get(key) if isinstance(content.get(key), list) else []
def item_text(value: Any) -> str: return e(value.get("text") or value.get("title") or value.get("label") if isinstance(value, dict) else value)

def render_component(component: str, content: dict, asset_name: str | None = None) -> str:
    component = component if component in COMPONENT_KINDS else "TextCard"
    title, body = text(content), e(content.get("body") or content.get("description") or content.get("subtitle") or "")
    if component in {"BigTitle","TextReveal"}: return f'<h2 class="hero-text">{title}</h2>{f"<p>{body}</p>" if body else ""}'
    if component in {"BulletList","NumberedList"}:
        tag="ol" if component=="NumberedList" else "ul"; return f'<h3>{title}</h3><{tag}>'+"".join(f'<li>{item_text(x)}</li>' for x in items(content)[:7])+f'</{tag}>'
    if component=="Quote": return f'<blockquote>“{title}”<footer>— {e(content.get("author"))}</footer></blockquote>'
    if component in {"TextCard","Callout"}: return f'<div class="callout-mark">{e(content.get("icon") or "◆")}</div><h3>{title}</h3><p>{body}</p>'
    if component=="IconHeader": return f'<div class="big-icon">{e(content.get("icon") or "◎")}</div><h2>{title}</h2><p>{body}</p>'
    if component=="StatNumber": return f'<div class="value">{e(content.get("value") or title)}</div><p>{e(content.get("label") or body)}</p><small>{e(content.get("source"))}</small>'
    if component in {"BarChart","LineChart"}:
        values=[float(v) for v in items(content,"values") if isinstance(v,(int,float))] or [32,56,44,78]; maximum=max(values) or 1
        bars="".join(f'<i style="--v:{max(5,v/maximum*100):.1f}%"><b>{e(v)}</b></i>' for v in values)
        return f'<h3>{title}</h3><div class="chart {"line-chart" if component=="LineChart" else "bar-chart"}">{bars}</div>'
    if component=="PieChart":
        values=[float((x.get("value") if isinstance(x,dict) else x) or 0) for x in items(content,"segments")] or [40,35,25]; total=sum(values) or 1; stops=[]; cursor=0
        for i,v in enumerate(values): nxt=cursor+v/total*100;stops.append(f'var(--chart-{i%5}) {cursor:.1f}% {nxt:.1f}%');cursor=nxt
        return f'<h3>{title}</h3><div class="pie" style="background:conic-gradient({",".join(stops)})"></div>'
    if component in {"ProgressBar","ProgressRing"}:
        value=max(0,min(100,float(content.get("value") or 0)))
        return f'<h3>{title}</h3><div class="{"ring" if component=="ProgressRing" else "progress"}" style="--progress:{value}"><span>{value:g}%</span></div>'
    if component=="ComparisonTable":
        columns=items(content,"columns");rows=items(content,"rows")
        return f'<h3>{title}</h3><table><thead><tr>'+"".join(f'<th>{item_text(x)}</th>' for x in columns)+"</tr></thead><tbody>"+"".join("<tr>"+"".join(f'<td>{item_text(x)}</td>' for x in (row if isinstance(row,list) else []))+"</tr>" for row in rows[:5])+"</tbody></table>"
    if component in {"IconCards","CarouselCards","FeatureGrid","CardGrid"}:
        cards=items(content,"cards") or items(content)
        return f'<h3>{title}</h3><div class="cards">'+"".join(f'<article><b>{item_text(x)}</b><p>{e(x.get("body") or x.get("description") if isinstance(x,dict) else "")}</p></article>' for x in cards[:6])+"</div>"
    if component=="ImageDisplay": return f'<img src="assets/{e(asset_name)}" alt="{title}"><p>{e(content.get("caption") or title)}</p>' if asset_name else f'<div class="image-placeholder">▧</div><p>{title}</p>'
    if component=="Timeline": return f'<h3>{title}</h3><div class="timeline">'+"".join(f'<div><i></i><b>{item_text(x)}</b><p>{e(x.get("description") if isinstance(x,dict) else "")}</p></div>' for x in items(content)[:6])+"</div>"
    if component=="TagCloud": return f'<h3>{title}</h3><div class="tags">'+"".join(f'<span>{item_text(x)}</span>' for x in (items(content,"tags") or items(content))[:12])+"</div>"
    if component=="TwoColumn":
        left,right=content.get("left") or {},content.get("right") or {}
        return f'<div class="two-col"><section><h3>{text(left)}</h3><p>{e(left.get("body"))}</p></section><section><h3>{text(right)}</h3><p>{e(right.get("body"))}</p></section></div>'
    if component=="FullBleedBg": return f'<div class="full-bg"'+(f' style="background-image:url(assets/{e(asset_name)})"' if asset_name else '')+f'><h2>{title}</h2></div>'
    if component=="Dashboard":
        return f'<h3>{title}</h3><div class="dashboard">'+"".join(f'<article><b>{e(x.get("value") if isinstance(x,dict) else x)}</b><span>{e(x.get("label") if isinstance(x,dict) else "")}</span></article>' for x in items(content,"metrics")[:6])+"</div>"
    if component=="Divider": return f'<div class="divider"></div><h3>{title}</h3>'
    if component=="AnimatedScene": return f'<div class="scene-symbol">{e(content.get("icon") or content.get("emoji") or "✦")}</div><h3>{title}</h3>'
    if component=="ParticleField": return '<div class="particles">'+"".join(f'<i style="--i:{i}"></i>' for i in range(18))+f'</div><h3>{title}</h3>'
    if component=="WaveBackground": return f'<div class="waves"><i></i><i></i><i></i></div><h3>{title}</h3>'
    return f'<h3>{title}</h3><p>{body}</p>'
