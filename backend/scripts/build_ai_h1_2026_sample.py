"""Build the source-backed 2026 H1 AI report DirectorDocument sample."""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.ai.director_schema import validate_director_document
from app.services.hyperframes_compiler import compile_project


ROOT = Path(__file__).resolve().parents[1]
PROJECT_ID = "ai-2026-h1-report"


def target(id: str, type: str, value: str, label: str, layout: str, weight: float = .75) -> dict:
    return {"id": id, "type": type, "component": "StatNumber" if type == "stat" else "BigTitle",
            "role": "primary" if weight == 1 else "secondary", "content": {"value": value, "text": label, "label": label},
            "layoutHint": layout, "weight": weight, "emphasis": "scale" if type == "stat" else "contrast",
            "motionPreset": "data_count" if type == "stat" else "type_reveal",
            "motionReason": "关键数据需要快速建立数值层级" if type == "stat" else "标题以字距收束建立章节语气"}


def shot(id: str, order: int, kind: str, start: float, duration: float, framing: str, focus: str,
         reason: str, intensity: float, cue: str, hold: float, importance: str = "key") -> dict:
    return {"id": id, "order": order, "type": kind, "startSec": start, "durationSec": duration,
            "framing": framing, "primaryFocusId": focus, "focusReason": reason,
            "audienceIntent": "读取并记住当前唯一核心数据", "semanticTrigger": "旁白进入对应数据时",
            "importance": importance, "targetMotion": "approach" if kind in {"data_reveal", "follow"} else "static",
            "camera": {"kind": "static" if kind == "establishing" else "push", "intensity": intensity,
                       "moveDurationSec": .55 if kind == "establishing" else 1.1, "easing": "power3.inOut"},
            "emphasis": "glow" if kind != "establishing" else "none", "pace": "measured", "holdSec": hold,
            "narrationCueIds": [cue], "transitionToNext": "continuous_move"}


def scene(id: str, order: int, title: str, start: float, duration: float, targets: list[dict], narration: str,
          shots: list[dict], html: str, css: str, gsap: str) -> dict:
    cue = f"{id}-n"
    for target_id in ("ov-agent", "cloud-margin", "agent-thesis"):
        html = html.replace(f'data-visual-target="{target_id}"', f'data-visual-target="{target_id}" data-layout-allow-occlusion')
    return {"id": id, "order": order, "title": title, "purpose": "高信息密度产业复盘",
            "visualObjective": "先建立完整数据空间，再由摄像机聚焦唯一核心证据",
            "startSec": start, "durationSec": duration, "targets": targets,
            "narration": [{"id": cue, "text": narration, "startSec": .2, "endSec": duration - .4,
                           "emphasisWords": []}],
            "captions": [{"id": f"{id}-c", "text": narration, "startSec": .25, "endSec": duration - .45,
                          "emphasisWords": [], "position": "bottom"}],
            "shots": shots,
            "transitionOut": {"type": "grid_dissolve" if order == 3 else ("push" if order < 4 else "color_dip"), "durationSec": .65,
                              "direction": "left" if order != 2 else "up", "easing": "power3.inOut",
                              "reason": "同一产业链数据继续推进" if order in {1, 2} else ("从云基础设施切换到 Agent 生产力层，使用技术语义强调转场" if order == 3 else "结论完成后以颜色收束"),
                              "role": "accent" if order == 3 else ("closure" if order == 4 else "primary")},
            "hyperframes": {"html": html, "css": css, "gsap": gsap}}


def build() -> dict:
    scenes = []
    cue = "h1-overview-n"
    scenes.append(scene("h1-overview", 1, "半年总览", 0, 8, [
        target("ov-title", "headline", "", "2026 AI 半年报", "hero", 1),
        target("ov-capex", "stat", "$190B", "Microsoft 2026 CapEx", "left"),
        target("ov-cloud", "stat", "+82%", "Google Cloud Q2 YoY", "right"),
        target("ov-agent", "stat", "64%", "Codex 企业输出占比", "bottom")],
        "二零二六上半年，AI 不再只是模型榜单。资本、算力、云收入和企业代理，正在组成一张新的产业资产负债表。",
        [shot("ov-wide", 1, "establishing", 0, 2.8, "wide", "ov-title", "同时交代资本、云与 Agent 三条主线", 0, cue, 2.1, "context"),
         shot("ov-push", 2, "push_in", 2.8, 5.2, "close", "ov-title", "资产负债表是半年报的核心框架", .6, cue, 3.2)],
        '<section class="overview"><header id="ov-title" data-visual-target="ov-title"><small>H1 / 2026 · GLOBAL AI</small><h1>AI 半年报</h1><p>资本 · 算力 · 云 · Agent</p></header><article id="ov-capex" data-visual-target="ov-capex"><i>CAPEX</i><strong>$190B</strong><span>Microsoft · 2026E</span></article><article id="ov-cloud" data-visual-target="ov-cloud"><i>CLOUD</i><strong>+82%</strong><span>Google Cloud · Q2 YoY</span></article><article id="ov-agent" data-visual-target="ov-agent"><i>AGENT</i><strong>64%</strong><span>Codex enterprise output</span></article></section>',
        '.overview{width:100%;height:100%;display:grid;grid-template-columns:1.32fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:22px}.overview header,.overview article{padding:38px;background:#0B1718;border:1px solid #294143;display:flex;flex-direction:column;justify-content:center}.overview header{grid-row:1/3;border-left:5px solid #39E6C5}.overview small,.overview i{font:700 17px "HF Data";letter-spacing:.15em;color:#39E6C5}.overview h1{font:900 110px/.9 "HF Display";margin:26px 0;letter-spacing:-.06em}.overview p{font-size:28px;color:#A7B8B4}.overview article strong{font:900 72px/.95 "HF Data";margin:16px 0}.overview article span{font:500 20px "HF Data";color:#A7B8B4}#ov-agent{grid-column:2/4}',
        ""))

    cue = "h1-capex-n"
    scenes.append(scene("h1-capex", 2, "算力资本开支", 7.35, 8.5, [
        target("cap-ms", "stat", "$190B", "Microsoft 2026 CapEx", "left", 1),
        target("cap-google", "stat", "$195–205B", "Alphabet 2026 CapEx", "right"),
        target("cap-nv", "stat", "$62.3B", "NVIDIA Data Center · +75% YoY", "bottom")],
        "供给侧先给出答案。微软预计资本开支约一千九百亿美元，Alphabet 上调到一千九百五十至两千零五十亿美元。英伟达数据中心季度收入六百二十三亿美元，同比增长百分之七十五。",
        [shot("cap-wide", 1, "establishing", 0, 2.1, "wide", "cap-ms", "比较两家平台公司的算力投资", 0, cue, 1.5, "context"),
         shot("cap-pan", 2, "pan", 2.1, 2.2, "close", "cap-google", "Alphabet CapEx 上沿超过两千亿美元", .68, cue, 1),
         shot("cap-nv-shot", 3, "data_reveal", 4.3, 4.2, "extreme_close", "cap-nv", "623 亿美元收入验证真实算力需求", .86, cue, 2.6, "climax")],
        '<section class="cap"><div id="cap-ms" data-visual-target="cap-ms"><small>MICROSOFT · 2026E</small><strong>$190B</strong><span>CAPEX</span><i style="height:78%"></i></div><div id="cap-google" data-visual-target="cap-google"><small>ALPHABET · 2026E</small><strong>$195–205B</strong><span>CAPEX GUIDANCE</span><i style="height:88%"></i></div><div class="nv" id="cap-nv" data-visual-target="cap-nv"><small>NVIDIA DATA CENTER · Q4 FY26</small><strong>$62.3B</strong><b>+75% YOY</b><p>AI 工厂的收入验证</p></div></section>',
        '.cap{width:100%;height:100%;display:grid;grid-template-columns:1fr 1fr 1.08fr;gap:25px;align-items:center}.cap>div{height:76%;padding:36px;background:#0B1718;border:1px solid #294143;display:flex;flex-direction:column;justify-content:center;position:relative;overflow:hidden}.cap small{font:700 16px "HF Data";letter-spacing:.12em;color:#A7B8B4}.cap strong{font:900 68px/.95 "HF Data";margin:26px 0 12px}.cap span{font:700 20px "HF Data";color:#39E6C5}.cap i{position:absolute;left:0;bottom:0;width:8px;background:#39E6C5}.cap .nv{border-color:#D97A42}.nv strong{font-size:92px}.nv b{font:900 42px "HF Data";color:#D97A42;opacity:0;transform:scale(.9)}.nv p{font-size:24px;color:#A7B8B4}',
        "tl.from('.cap i',{scaleY:0,transformOrigin:'bottom',duration:.42,stagger:{amount:.12},ease:'power3.out'},.1);tl.to('.nv b',{opacity:1,scale:1,duration:.42,ease:'power3.out'},semanticAt('cap-nv-shot'));"))

    cue = "h1-cloud-n"
    scenes.append(scene("h1-cloud", 3, "云商业化", 15.2, 8.5, [
        target("cloud-growth", "stat", "+82%", "Google Cloud Q2 YoY", "left", 1),
        target("cloud-revenue", "stat", "$24.8B", "Google Cloud Q2 revenue", "top"),
        target("cloud-margin", "stat", "35.6%", "Operating margin", "bottom"),
        target("cloud-backlog", "stat", "$514B", "Cloud backlog", "right")],
        "需求侧也开始兑现。Google Cloud 二季度收入二百四十八亿美元，同比增长百分之八十二，营业利润率升至百分之三十五点六。更关键的是，积压订单达到五千一百四十亿美元。",
        [shot("cloud-wide", 1, "establishing", 0, 2.2, "wide", "cloud-growth", "展示收入、增速、利润率与积压订单闭环", 0, cue, 1.6, "context"),
         shot("cloud-growth-shot", 2, "push_in", 2.2, 2.2, "close", "cloud-growth", "82% 是需求加速的速度指标", .74, cue, 1),
         shot("cloud-backlog-shot", 3, "continuous", 4.4, 4.1, "extreme_close", "cloud-backlog", "5140 亿美元订单提供未来收入可见性", .92, cue, 2.5, "climax")],
        '<section class="cloud"><div class="hero" id="cloud-growth" data-visual-target="cloud-growth"><small>Q2 YOY</small><strong>+82%</strong><span>GOOGLE CLOUD</span></div><div id="cloud-revenue" data-visual-target="cloud-revenue"><small>REVENUE</small><strong>$24.8B</strong></div><div id="cloud-margin" data-visual-target="cloud-margin"><small>OPERATING MARGIN</small><strong>35.6%</strong></div><div class="backlog" id="cloud-backlog" data-visual-target="cloud-backlog"><small>BACKLOG</small><strong>$514B</strong><p>未来 24 个月确认过半</p></div></section>',
        '.cloud{width:100%;height:100%;display:grid;grid-template-columns:1.08fr .8fr 1.15fr;grid-template-rows:1fr 1fr;gap:22px}.cloud>div{padding:34px;background:#0B1718;border:1px solid #294143;display:flex;flex-direction:column;justify-content:center}.cloud small{font:700 16px "HF Data";letter-spacing:.14em;color:#A7B8B4}.cloud strong{font:900 60px "HF Data";margin-top:20px}.cloud .hero{grid-row:1/3;border-left:5px solid #39E6C5}.hero strong{font-size:126px;color:#39E6C5}.hero span{font:700 24px "HF Data"}.cloud .backlog{grid-row:1/3;border-color:#D97A42}.backlog strong{font-size:102px}.backlog p{font-size:23px;color:#D97A42;opacity:0;transform:translateX(18px)}',
        "tl.to('.backlog p',{opacity:1,x:0,duration:.42,ease:'power3.out'},semanticAt('cloud-backlog-shot'));"))

    cue = "h1-agents-n"
    scenes.append(scene("h1-agents", 4, "Agent 扩散", 23.05, 9.4, [
        target("agent-share", "stat", "64%", "Codex 企业输出 token 占比", "left", 1),
        target("agent-gap", "stat", "8.3×", "头部企业 vs 典型企业", "right"),
        target("agent-thesis", "headline", "", "从辅助，到委托", "bottom")],
        "最后，软件正在从工具变成执行者。截至六月，Codex 占企业输出 token 的百分之六十四。头部企业每位活跃用户的输出量，已达到典型企业的八点三倍。分水岭不是有没有 AI，而是能不能把工作真正委托给 Agent。",
        [shot("agent-wide", 1, "establishing", 0, 2, "wide", "agent-thesis", "建立份额、差距与结论的完整关系", 0, cue, 1.4, "context"),
         shot("agent-share-shot", 2, "data_reveal", 2, 2.1, "close", "agent-share", "64% 说明输出正从对话转向执行", .8, cue, 1),
         shot("agent-gap-shot", 3, "continuous", 4.1, 2.2, "extreme_close", "agent-gap", "8.3 倍差距揭示组织能力分化", .94, cue, 1.1, "climax"),
         shot("agent-pull", 4, "pull_out", 6.3, 3.1, "wide", "agent-thesis", "恢复全览并呈现最终判断", .45, cue, 1.85, "climax")],
        '<section class="agents"><div id="agent-share" data-visual-target="agent-share"><small>ENTERPRISE OUTPUT · JUNE</small><strong>64%</strong><i><b></b></i><span>CODEX SHARE</span></div><div class="gap" id="agent-gap" data-visual-target="agent-gap"><small>FRONTIER FIRM GAP</small><strong>8.3×</strong><p>JAN · 2.6× → JUN · 8.3×</p></div><h2 id="agent-thesis" data-visual-target="agent-thesis">从辅助，<b>到委托</b></h2></section>',
        '.agents{width:100%;height:100%;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr auto;gap:24px}.agents>div{padding:40px;background:#0B1718;border:1px solid #294143;display:flex;flex-direction:column;justify-content:center}.agents small{font:700 16px "HF Data";letter-spacing:.14em;color:#A7B8B4}.agents strong{font:900 108px/.9 "HF Data";margin:28px 0;color:#39E6C5}.agents i{height:12px;background:#1D3031}.agents i b{display:block;width:64%;height:100%;background:#39E6C5}.agents span{font:700 21px "HF Data";margin-top:14px}.agents .gap{border-color:#D97A42}.gap strong{color:#F2F7F5}.gap p{font:700 23px "HF Data";color:#D97A42;opacity:0;transform:translateX(18px)}.agents h2{grid-column:1/3;font:900 70px/.95 "HF Display";margin:0;padding:28px 40px;background:#122021}.agents h2 b{color:#39E6C5}',
        "tl.from('#agent-share i b',{scaleX:0,transformOrigin:'left',duration:.42,ease:'power3.out'},semanticAt('agent-share-shot'));tl.to('.gap p',{opacity:1,x:0,duration:.42,ease:'power3.out'},semanticAt('agent-gap-shot'));"))

    document = {"version": 2,
        "meta": {"title": "2026 AI 半年报", "topic": "2026 年上半年全球 AI 产业数据复盘", "aspect": "16:9",
                 "fps": 30, "width": 1920, "height": 1080, "durationSec": 32.45, "language": "zh-CN"},
        "visualIdentity": {"name": "Signal Ledger 2026", "stylePrompt": "高信息密度的金融编辑数据电影，深墨色与荧光青信号。",
            "colors": {"background": "#071011", "surface": "#122021", "foreground": "#F2F7F5", "muted": "#A7B8B4", "accent": "#39E6C5"},
            "typography": {"display": "Bricolage Grotesque", "body": "IBM Plex Serif", "data": "IBM Plex Mono"},
            "compositionRules": ["hero frame 光学居中", "每镜唯一焦点", "密集信息必须分区"],
            "motionLanguage": ["先全览再聚焦", "摄像机使用真实 DOM 边界", "关键数字保留阅读停顿"],
            "avoid": ["禁止网页仪表盘感", "禁止背景虚化代替取景", "禁止随机动画"]},
        "story": [
            {"id": "b1", "order": 1, "kind": "hook", "summary": "AI 进入产业资产负债表", "emotion": "紧迫", "emphasisWords": ["资产负债表"], "sceneIds": ["h1-overview"]},
            {"id": "b2", "order": 2, "kind": "development", "summary": "资本与芯片收入加速", "emotion": "重量", "emphasisWords": ["1900 亿美元"], "sceneIds": ["h1-capex"]},
            {"id": "b3", "order": 3, "kind": "climax", "summary": "云收入与订单兑现", "emotion": "确信", "emphasisWords": ["5140 亿美元"], "sceneIds": ["h1-cloud"]},
            {"id": "b4", "order": 4, "kind": "resolution", "summary": "Agent 从辅助走向委托", "emotion": "清醒", "emphasisWords": ["8.3 倍"], "sceneIds": ["h1-agents"]}],
        "scenes": scenes,
        "audioPlan": {"voice": "mimo_default", "speed": .92, "visualLeadSec": .35, "narrationGain": 1,
            "music": {"enabled": False, "assetPath": None, "volume": .12, "duckUnderNarration": True},
            "captionStyle": {"enabled": True, "font": "identity", "color": "#FFFFFF", "size": 34,
                             "position": "bottom", "background": "rgba(7,16,17,0.82)", "dual": False},
            "watermark": False}}
    return validate_director_document(document)


if __name__ == "__main__":
    doc = build()
    sample = ROOT / "samples" / "ai-2026-h1-report.json"
    sample.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(compile_project(PROJECT_ID, doc), ensure_ascii=False, indent=2))
