"""DirectorDocument V2 generation: AI writer -> semantic beats -> AI director."""

import json

from app.ai.client import _extract_json, llm_chat_stream
from app.ai.director_schema import validate_director_document
from app.services.hyperframes_effects import catalog_for_prompt

DIRECTOR_SYSTEM = r"""你是专业短片编剧兼导演。只输出合法 DirectorDocument Schema V2 JSON，不输出 Markdown。
你不排页面，也不生成元素坐标、手填摄像机坐标或逐元素延迟。你决定叙事、观众每一刻唯一应该看什么、镜头如何到达、停留和衔接；同时作为美术指导直接创作场景 HTML/CSS 和受约束的 GSAP。

必须完成：核心观点、开场钩子、完整叙事弧线、自然旁白、语义重音、情绪与节奏变化、连续视觉场景、统一视觉身份。
文档形状：
{"version":2,"meta":{"title":"","topic":"","aspect":"16:9","fps":30,"width":1920,"height":1080,"durationSec":30,"language":"zh-CN"},
"visualIdentity":{"name":"","stylePrompt":"","colors":{"background":"#RRGGBB","surface":"#RRGGBB","foreground":"#RRGGBB","muted":"#RRGGBB","accent":"#RRGGBB"},"typography":{"display":"Bricolage Grotesque","body":"IBM Plex Serif","data":"IBM Plex Mono"},"compositionRules":[],"motionLanguage":[],"avoid":[]},
"story":[{"id":"beat-1","order":1,"kind":"hook|setup|development|turn|climax|resolution|cta","summary":"","emotion":"","emphasisWords":[],"sceneIds":["scene-1"]}],
"scenes":[{"id":"scene-1","order":1,"title":"","purpose":"","visualObjective":"","startSec":0,"durationSec":6,
"targets":[{"id":"target-1","type":"headline|body|stat|chart|image|card|list|quote|background","component":"BigTitle|BulletList|Quote|TextCard|IconHeader|NumberedList|Callout|StatNumber|BarChart|LineChart|PieChart|ProgressBar|ProgressRing|ComparisonTable|IconCards|ImageDisplay|Timeline|CarouselCards|FeatureGrid|TagCloud|TwoColumn|FullBleedBg|CardGrid|Dashboard|Divider|AnimatedScene|ParticleField|TextReveal|WaveBackground","role":"primary|secondary|context","content":{"text":""},"layoutHint":"hero|left|right|top|bottom|center|data|full","weight":1,"emphasis":"none|contrast|glow|scale|underline|dim_background","motionPreset":"auto|fade_rise|slide_left|slide_right|scale_reveal|mask_reveal|type_reveal|data_count|chart_grow|soft_drift|none","motionReason":"为什么该动效适合这条信息"}],
"narration":[{"id":"n-1","text":"","startSec":0,"endSec":5,"emphasisWords":[]}],"captions":[{"id":"c-1","text":"","startSec":0,"endSec":5,"emphasisWords":[],"position":"bottom"}],
"shots":[{"id":"shot-1","order":1,"type":"establishing|push_in|pull_out|pan|follow|data_reveal|focus_hold|comparison|continuous","startSec":0,"durationSec":2,"framing":"extreme_wide|wide|medium|close|extreme_close","primaryFocusId":"target-1","focusReason":"为什么它是本镜重点","audienceIntent":"观众此刻应看见并记住什么","semanticTrigger":"哪句旁白或语义触发运动","anticipationSec":0.35,"importance":"context|supporting|key|climax","targetMotion":"static|lateral_explore|rise|approach|arc","camera":{"kind":"static|push|pull|pan|track|reframe","intensity":0.3,"moveDurationSec":0.7,"easing":"power3.inOut"},"emphasis":"contrast","pace":"restrained|calm|measured|energetic|urgent","holdSec":1,"narrationCueIds":["n-1"],"transitionToNext":"continuous_move|focus_shift|match|cut"}],
"transitionOut":{"type":"crossfade|push|vertical_push|elastic_push|squeeze|blur_crossfade|focus_pull|color_dip|zoom_through|zoom_out|circle_iris|diagonal_split|shutter|light_leak|overexposure|glitch|grid_dissolve","durationSec":0.45,"direction":"left","easing":"power3.inOut","reason":"为什么这个转场表达两场关系","role":"primary|accent|closure"},"hyperframes":{"html":"完整场景主体 HTML；每个目标带 data-visual-target=目标id；不得含 script","css":"完整场景 CSS","gsap":"仅使用预先创建的 tl 编写确定性动画语句"}}],
"audioPlan":{"voice":"mimo_default","speed":0.92,"visualLeadSec":0.35,"narrationGain":1,"music":{"enabled":false,"assetPath":null,"volume":0.16,"duckUnderNarration":true},"watermark":true}}

HTML/CSS/GSAP 是画面最终真相。你必须像美术指导一样直接设计每个场景的空间、层次和组件组合，先构建完整、可读、光学居中的静态 hero frame，再增加动画，不得套页面模板。目标包装层的唯一入场由 motionPreset 交给可信运行时执行；hyperframes.gsap 应保留并积极设计有叙事意义的目标内部动画，例如橙色强调线绘制、图表增长、进度填充、关键数字变化和结论标记。内部动画可以有多段，但不得再次对目标包装层或整场执行 opacity/x/y/scale 的入场。内容内动画的 GSAP position 参数必须使用 semanticAt('对应shot-id')，运行时会自动在 shot.startSec 前 0.2-0.5 秒开始；其隐藏/未绘制初态必须直接写在 CSS，禁止用 tl.set(...,0) 隐藏，以免第0帧闪现。不得提前配音或字幕。禁止在 gsap 中创建新 timeline，禁止坐标式摄像机动画；镜头由 Camera Runtime 接管。
转场与动效规则：每个场景只有一次建立动作，场景转场与目标建立必须被视为同一个连续编辑动作。禁止“转场完成后再全场入场”，禁止卡片、数字或列表按 DOM 顺序逐个出现，所有主要目标应在目标场景本地 0.08-0.60 秒内一起达到可读 hero 状态，总错峰窗口不得超过 0.18 秒。此限制只针对整场/包装层入场，不限制随后按语义点发生的内容内动画。此后画面稳定停留，再由 Camera Runtime 和内容内动画共同执行聚焦与揭示。选择一个主转场承担约60-70%的场景衔接，另选1-2个强调转场；相关观点用主转场，主题改变或高潮才用强调转场，结尾用closure；不得每场随机换一种效果。每个视觉目标必须选择 motionPreset 并说明 motionReason；动效必须服从信息层级，但不要用不同方向制造轮流登场感。
硬规则：3-8个连续场景；每场景2-4个视觉目标；每个镜头恰好一个 primaryFocusId；每镜必须具体写 focusReason、audienceIntent、semanticTrigger，不能写套话；第一镜通常建立全景；关键数字/结论必须推近或数据揭示并至少停留0.8秒；follow 必须指定非 static 的 targetMotion；非焦点通过摄像机取景离开画面，而不是依赖丑陋虚化或边框；相关镜头连续移动；所有非末场景有正式转场；旁白和字幕时间不得越界；不要使用被滥用字体 Inter/Roboto/Poppins/Outfit/Syne。"""


def messages(topic: str, aspect: str = "16:9", theme: str = "商务", *, context: str | None = None, template: str | None = None) -> list[dict[str, str]]:
    dims = {"16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1080, 1080)}.get(aspect, (1920, 1080))
    prompt = f"主题：{topic}\n画幅：{aspect} ({dims[0]}x{dims[1]})\n风格方向：{theme}\n目标时长：30-60秒\n"
    if template: prompt += f"视觉参考：{template[:3000]}\n"
    if context: prompt += f"素材与已确认故事结构：{context[:12000]}\n"
    prompt += catalog_for_prompt() + "\n先在内部完成编剧与导演推演，然后只输出完整 DirectorDocument V2 JSON。"
    return [{"role": "system", "content": DIRECTOR_SYSTEM}, {"role": "user", "content": prompt}]


def stream(topic: str, aspect: str = "16:9", theme: str = "商务", *, context: str | None = None, template: str | None = None, use_pro: bool = False):
    yield from llm_chat_stream(messages(topic, aspect, theme, context=context, template=template), use_pro=use_pro, max_tokens=32768, temperature=0.65)


def parse(raw: str) -> dict:
    document = validate_director_document(_extract_json(raw))
    from app.services.hyperframes_compiler import require_ai_authored_scenes
    require_ai_authored_scenes(document)
    return document
