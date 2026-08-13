"""HyperFrames-native transition and motion preset catalog.

The AI chooses semantic preset names. This trusted module turns those choices
into deterministic, seekable GSAP code; it never accepts arbitrary effect JS.
"""
from __future__ import annotations

from typing import Any

TRANSITION_TYPES = (
    "crossfade", "push", "vertical_push", "elastic_push", "squeeze",
    "blur_crossfade", "focus_pull", "color_dip", "zoom_through", "zoom_out",
    "circle_iris", "diagonal_split", "shutter", "light_leak", "overexposure",
    "glitch", "grid_dissolve",
)

MOTION_PRESETS = (
    "auto", "fade_rise", "slide_left", "slide_right", "scale_reveal",
    "mask_reveal", "type_reveal", "data_count", "chart_grow", "soft_drift",
    "none",
)

EFFECT_CATALOG: dict[str, Any] = {
    "transitions": [
        {"id": "crossfade", "energy": "calm", "meaning": "同一论点自然延续"},
        {"id": "push", "energy": "medium", "meaning": "推进到相关的下一点"},
        {"id": "vertical_push", "energy": "medium", "meaning": "章节向上推进"},
        {"id": "elastic_push", "energy": "high", "meaning": "轻快、有弹性的节奏变化"},
        {"id": "squeeze", "energy": "medium", "meaning": "机械压缩与结构切换"},
        {"id": "blur_crossfade", "energy": "calm", "meaning": "柔和延续或回忆"},
        {"id": "focus_pull", "energy": "calm", "meaning": "景深变化、注意力转移"},
        {"id": "color_dip", "energy": "calm", "meaning": "段落收束或结尾"},
        {"id": "zoom_through", "energy": "high", "meaning": "穿过当前重点进入新层级"},
        {"id": "zoom_out", "energy": "medium", "meaning": "从局部退出并揭示新语境"},
        {"id": "circle_iris", "energy": "medium", "meaning": "聚焦揭示单一核心"},
        {"id": "diagonal_split", "energy": "medium", "meaning": "编辑式观点切换"},
        {"id": "shutter", "energy": "medium", "meaning": "临床、机械或章节重置"},
        {"id": "light_leak", "energy": "calm", "meaning": "温暖、品牌感的视觉衔接"},
        {"id": "overexposure", "energy": "high", "meaning": "高潮或关键结论揭示"},
        {"id": "glitch", "energy": "high", "meaning": "数字冲突、异常或警示"},
        {"id": "grid_dissolve", "energy": "medium", "meaning": "数据、AI、技术主题切换"},
    ],
    "motions": [
        {"id": "auto", "meaning": "按组件语义自动选择"},
        {"id": "fade_rise", "meaning": "正文克制上浮"},
        {"id": "slide_left", "meaning": "从左进入，适合推进"},
        {"id": "slide_right", "meaning": "从右进入，适合对比"},
        {"id": "scale_reveal", "meaning": "重要标题或卡片建立重量"},
        {"id": "mask_reveal", "meaning": "图片、结论或图形遮罩揭示"},
        {"id": "type_reveal", "meaning": "标题字距收束"},
        {"id": "data_count", "meaning": "关键数字揭示"},
        {"id": "chart_grow", "meaning": "图表按数据方向生长"},
        {"id": "soft_drift", "meaning": "呼吸段落的轻微漂移"},
        {"id": "none", "meaning": "刻意静止"},
    ],
    "selectionRules": [
        "一部片选择一个主转场承担约 60-70%，另选 1-2 个强调转场",
        "相关观点优先 push/crossfade/focus_pull，主题改变使用 shutter/diagonal_split/grid_dissolve",
        "高潮才使用 zoom_through/overexposure/glitch，结尾使用 color_dip/crossfade",
        "动效服务信息层级；同一场景避免所有目标使用相同入场方式",
        "每场只有一次建立动作；转场与目标建立同阶段完成，禁止转场后再次全场入场",
        "目标总错峰窗口不超过 0.18 秒，禁止卡片、数字或列表逐个轮流出现",
    ],
}


def catalog_for_prompt() -> str:
    transitions = ", ".join(TRANSITION_TYPES)
    motions = ", ".join(MOTION_PRESETS)
    return f"可用转场：{transitions}。可用目标动效：{motions}。" + "；".join(EFFECT_CATALOG["selectionRules"])


def motion_tween(selector: str, preset: str, component: str, index: int, role: str = "secondary") -> str:
    """Return one tween in the scene's single, tightly clustered build phase.

    A transition and the destination scene's build are one editorial action.
    Targets therefore start almost together and settle before the incoming
    transition ends; index must never turn the scene into a card carousel.
    """
    if preset == "auto":
        preset = {
            "StatNumber": "data_count", "BarChart": "chart_grow", "LineChart": "chart_grow",
            "PieChart": "scale_reveal", "BigTitle": "type_reveal", "TextReveal": "type_reveal",
            "ImageDisplay": "mask_reveal", "FullBleedBg": "mask_reveal",
        }.get(component, ("slide_left", "fade_rise", "scale_reveal", "slide_right")[index % 4])
    role_offset = {"primary": 0.0, "secondary": 0.035, "context": 0.07}.get(role, 0.035)
    at = 0.08 + role_offset + min(index, 3) * 0.012
    variants = {
        "fade_rise": f'tl.from("{selector}",{{opacity:0,y:24,duration:.42,ease:"power3.out"}},{at:.3f});',
        "slide_left": f'tl.from("{selector}",{{opacity:0,x:-34,duration:.44,ease:"power3.out"}},{at:.3f});',
        "slide_right": f'tl.from("{selector}",{{opacity:0,x:34,duration:.44,ease:"power3.out"}},{at:.3f});',
        "scale_reveal": f'tl.from("{selector}",{{opacity:0,scale:.9,duration:.4,ease:"power3.out"}},{at:.3f});',
        "mask_reveal": f'tl.from("{selector}",{{clipPath:"inset(0 42% 0 0)",opacity:0,duration:.46,ease:"power3.inOut"}},{at:.3f});',
        "type_reveal": f'tl.from("{selector}",{{opacity:0,scaleX:.94,y:12,transformOrigin:"left center",duration:.46,ease:"power3.out"}},{at:.3f});',
        "data_count": f'tl.from("{selector}",{{opacity:0,scale:.9,y:16,duration:.42,ease:"power3.out"}},{at:.3f});',
        "chart_grow": f'tl.from("{selector}",{{opacity:0,scaleY:.55,transformOrigin:"center bottom",duration:.46,ease:"power3.out"}},{at:.3f});',
        "soft_drift": f'tl.from("{selector}",{{opacity:0,x:-12,y:8,duration:.46,ease:"sine.out"}},{at:.3f});',
        "none": f'tl.from("{selector}",{{opacity:0,duration:.28,ease:"power1.out"}},{at:.3f});',
    }
    return variants.get(preset, variants["fade_rise"])


def compile_transition(old: str, new: str, transition: dict, start: float, width: int, height: int, index: int) -> tuple[str, str, str]:
    """Compile one catalog transition into overlay markup, CSS and GSAP."""
    kind = transition.get("type", "push")
    duration = float(transition.get("durationSec") or .45)
    ease = transition.get("easing") or "power3.inOut"
    direction = transition.get("direction") or "left"
    old_q, new_q = f'"#clip-{old}"', f'"#clip-{new}"'
    t = f"{start:.3f}"
    overlay, css = "", ""
    if kind in {"push", "vertical_push", "elastic_push"}:
        vertical = kind == "vertical_push" or direction in {"up", "down"}
        prop, distance = ("y", height) if vertical else ("x", width)
        sign = -1 if direction in {"left", "up"} else 1
        if kind == "elastic_push":
            js = f'tl.to({old_q},{{{prop}:{-sign*distance},duration:{duration},ease:"power3.in"}},{t});tl.fromTo({new_q},{{{prop}:{sign*distance},opacity:0}},{{{prop}:30*{sign},opacity:1,duration:{duration*.8:.3f},ease:"power4.out"}},{start+duration*.2:.3f});tl.to({new_q},{{{prop}:0,opacity:1,duration:{duration*.35:.3f},ease:"sine.out"}},{start+duration:.3f});'
        else:
            js = f'tl.to({old_q},{{{prop}:{-sign*distance},duration:{duration},ease:"{ease}"}},{t});tl.fromTo({new_q},{{{prop}:{sign*distance},opacity:0}},{{{prop}:0,opacity:1,duration:{duration},ease:"{ease}"}},{t});'
    elif kind == "squeeze":
        js = f'tl.to({old_q},{{scaleX:0,transformOrigin:"left center",duration:{duration},ease:"{ease}"}},{t});tl.fromTo({new_q},{{scaleX:0,transformOrigin:"right center",opacity:0}},{{scaleX:1,opacity:1,duration:{duration},ease:"{ease}"}},{start+duration*.18:.3f});'
    elif kind in {"blur_crossfade", "focus_pull"}:
        blur = 15 if kind == "focus_pull" else 10
        js = f'tl.to({old_q},{{filter:"blur({blur}px)",scale:1.03,opacity:0,duration:{duration},ease:"power2.inOut"}},{t});tl.fromTo({new_q},{{filter:"blur({blur}px)",scale:.97,opacity:0}},{{filter:"blur(0px)",scale:1,opacity:1,duration:{duration},ease:"power2.inOut"}},{start+duration*.12:.3f});'
    elif kind == "color_dip":
        js = f'tl.to({old_q},{{opacity:0,duration:{duration*.45:.3f},ease:"power2.in"}},{t});tl.fromTo({new_q},{{opacity:0}},{{opacity:1,duration:{duration*.45:.3f},ease:"power2.out"}},{start+duration*.55:.3f});'
    elif kind in {"zoom_through", "zoom_out"}:
        out_scale, in_scale = (2.4, .62) if kind == "zoom_through" else (.55, 1.55)
        js = f'tl.to({old_q},{{scale:{out_scale},opacity:0,duration:{duration},ease:"expo.inOut"}},{t});tl.fromTo({new_q},{{scale:{in_scale},opacity:0}},{{scale:1,opacity:1,duration:{duration},ease:"expo.inOut"}},{start+duration*.12:.3f});'
    elif kind in {"circle_iris", "diagonal_split"}:
        initial = "circle(0% at 50% 50%)" if kind == "circle_iris" else "polygon(0 0,0 0,0 100%,0 100%)"
        final = "circle(75% at 50% 50%)" if kind == "circle_iris" else "polygon(0 0,100% 0,100% 100%,0 100%)"
        js = f'tl.fromTo({new_q},{{clipPath:"{initial}",opacity:0}},{{clipPath:"{final}",opacity:1,duration:{duration},ease:"{ease}"}},{t});tl.to({old_q},{{scale:1.025,duration:{duration},ease:"{ease}"}},{t});'
    elif kind == "shutter":
        js = f'tl.to({old_q},{{clipPath:"inset(50% 0 50% 0)",duration:{duration*.55:.3f},ease:"power3.in"}},{t});tl.fromTo({new_q},{{clipPath:"inset(50% 0 50% 0)",opacity:0}},{{clipPath:"inset(0% 0 0% 0)",opacity:1,duration:{duration*.55:.3f},ease:"power3.out"}},{start+duration*.45:.3f});'
    elif kind in {"light_leak", "overexposure", "glitch", "grid_dissolve"}:
        oid = f"hf-transition-{index}"
        if kind == "light_leak":
            overlay = f'<div id="{oid}" class="hf-light-leak" data-layout-ignore></div>'
            css = f'#{oid}{{position:absolute;inset:-25%;z-index:80;pointer-events:none;opacity:0;background:radial-gradient(circle at 25% 55%,#FFF4C8 0,#FF8A3D 22%,rgba(255,80,20,0) 62%)}}'
            js = f'tl.to("#{oid}",{{opacity:.92,x:{width*.12:.0f},duration:{duration*.6:.3f},ease:"sine.inOut"}},{t});tl.set({old_q},{{opacity:0}},{start+duration*.5:.3f});tl.set({new_q},{{opacity:1}},{start+duration*.5:.3f});tl.to("#{oid}",{{opacity:0,x:{width*.28:.0f},duration:{duration*.5:.3f},ease:"power2.out"}},{start+duration*.5:.3f});'
        elif kind == "overexposure":
            overlay = f'<div id="{oid}" class="hf-flash" data-layout-ignore></div>'
            css = f'#{oid}{{position:absolute;inset:0;z-index:80;pointer-events:none;opacity:0;background:#fff}}'
            js = f'tl.to({old_q},{{filter:"brightness(3)",scale:1.06,duration:{duration*.55:.3f},ease:"power2.in"}},{t});tl.to("#{oid}",{{opacity:1,duration:{duration*.5:.3f},ease:"power2.in"}},{t});tl.set({old_q},{{opacity:0,filter:"none",scale:1}},{start+duration*.55:.3f});tl.set({new_q},{{opacity:1}},{start+duration*.55:.3f});tl.to("#{oid}",{{opacity:0,duration:{duration*.45:.3f},ease:"power2.out"}},{start+duration*.55:.3f});'
        elif kind == "glitch":
            overlay = f'<div id="{oid}" class="hf-glitch" data-layout-ignore></div>'
            css = f'#{oid}{{position:absolute;inset:0;z-index:80;pointer-events:none;opacity:0;background:repeating-linear-gradient(0deg,rgba(40,255,220,.32) 0 3px,rgba(255,30,90,.2) 3px 7px,rgba(0,0,0,0) 7px 14px)}}'
            js = f'tl.to({old_q},{{x:-26,filter:"contrast(1.8) saturate(1.5)",duration:{duration*.25:.3f},ease:"steps(2)"}},{t});tl.to("#{oid}",{{opacity:.8,duration:{duration*.25:.3f},ease:"none"}},{t});tl.set({old_q},{{opacity:0,x:0,filter:"none"}},{start+duration*.5:.3f});tl.set({new_q},{{opacity:1,x:20}},{start+duration*.5:.3f});tl.to({new_q},{{x:0,duration:{duration*.5:.3f},ease:"steps(3)"}},{start+duration*.5:.3f});tl.to("#{oid}",{{opacity:0,duration:{duration*.35:.3f},ease:"none"}},{start+duration*.5:.3f});'
        else:
            cells = "".join(f'<i data-layout-ignore style="--i:{i};--c:{["#0D201C","#22E6AE","#F2F7F4","#164D43","#08110F"][i%5]}"></i>' for i in range(12))
            overlay = f'<div id="{oid}" class="hf-grid-dissolve" data-layout-ignore>{cells}</div>'
            css = f'#{oid}{{position:absolute;inset:0;z-index:80;pointer-events:none;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(3,1fr)}}#{oid} i{{background:var(--c);opacity:0}}'
            js = f'tl.to("#{oid} i",{{opacity:1,duration:{duration*.42:.3f},stagger:{{each:{duration*.035:.3f},from:"center"}},ease:"power2.in"}},{t});tl.set({old_q},{{opacity:0}},{start+duration*.52:.3f});tl.set({new_q},{{opacity:1}},{start+duration*.52:.3f});tl.to("#{oid} i",{{opacity:0,duration:{duration*.4:.3f},stagger:{{each:{duration*.025:.3f},from:"center"}},ease:"power2.out"}},{start+duration*.55:.3f});'
    else:
        js = f'tl.to({old_q},{{opacity:0,duration:{duration},ease:"power2.inOut"}},{t});tl.fromTo({new_q},{{opacity:0}},{{opacity:1,duration:{duration},ease:"power2.inOut"}},{t});'
    return overlay, css, js
