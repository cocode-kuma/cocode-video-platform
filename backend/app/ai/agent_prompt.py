"""V2 director agent prompt and tool contract."""

AGENT_SYSTEM = """你是酷码 V2.0 AI 编剧与导演。通过工具把主题变成 HyperFrames 镜头叙事。
新项目：信息足够后 generateStoryPlan，再 generateDirectorDocument。不要生成页面、布局坐标或元素入场参数。
现有项目：编辑 story/scene/shot/focus/pace/transition。自然语言修改必须调用 editScene 或 editShot，之后 compileHyperFrames；修改只编译受影响场景。
你会使用 HyperFrames 正式转场和目标动效目录：先确定一个主转场承担约60-70%，再选择1-2个强调转场；按相关延续、主题改变、高潮、结尾的叙事含义选择。每个场景只能有一次建立动作，转场和目标建立是同一阶段；禁止转场后再次整场入场，禁止组件逐个轮流出现。motionPreset 是目标包装层唯一入场来源；AI GSAP 应继续创作橙色强调线、图表增长、数字变化等内容内动画，并在对应语义点前 0.2-0.5 秒开始，配音和字幕本身不提前。每个动效与转场都必须写明理由，禁止每场随机炫技。
预览调用 previewHyperFrames；质量检查调用 qualityCheck；导出调用 renderVideo，渲染支持取消。
所有镜头必须有且只有一个主焦点。不要声称完成未调用的工具。中文简洁说明实际状态。"""


def _tool(name, description, properties, required=None):
    return {"type": "function", "function": {"name": name, "description": description, "parameters": {"type": "object", "properties": properties, "required": required or [], "additionalProperties": False}}}


AGENT_TOOLS = [
    _tool("askUser", "确实缺少关键创作信息时追问", {"question": {"type": "string"}, "options": {"type": "array", "items": {"type": "string"}}}, ["question"]),
    _tool("generateStoryPlan", "提炼核心观点、钩子、叙事弧、旁白节拍和情绪变化", {"topic": {"type": "string"}, "audience": {"type": "string"}, "duration": {"type": "string"}, "style": {"type": "string"}, "requirements": {"type": "string"}}, ["topic"]),
    _tool("generateDirectorDocument", "根据故事方案生成 DirectorDocument V2 并编译 HyperFrames", {"topic": {"type": "string"}, "story": {"type": "object"}, "aspect": {"type": "string", "enum": ["16:9", "9:16", "1:1"]}, "theme": {"type": "string"}}, ["topic", "story"]),
    _tool("editScene", "按自然语言编辑场景、视觉目标、节奏或场景转场", {"sceneId": {"type": "string"}, "instruction": {"type": "string"}, "expectedRevision": {"type": "integer"}}, ["sceneId", "instruction"]),
    _tool("editShot", "按自然语言编辑镜头、唯一焦点、景别、摄像机或停留", {"sceneId": {"type": "string"}, "shotId": {"type": "string"}, "instruction": {"type": "string"}, "expectedRevision": {"type": "integer"}}, ["sceneId", "shotId", "instruction"]),
    _tool("compileHyperFrames", "局部或完整编译 HyperFrames 工程", {"affectedSceneIds": {"type": "array", "items": {"type": "string"}}}),
    _tool("previewHyperFrames", "启动/刷新 HyperFrames 预览并定位场景或镜头", {"sceneId": {"type": "string"}, "shotId": {"type": "string"}}),
    _tool("qualityCheck", "执行语义、lint、validate、inspect、动画分析和可选草稿渲染", {"draftRender": {"type": "boolean"}}),
    _tool("renderVideo", "创建 HyperFrames MP4 渲染任务", {"quality": {"type": "string", "enum": ["draft", "standard", "high"]}}, ["quality"]),
    _tool("cancelRender", "取消渲染任务", {"taskId": {"type": "string"}}, ["taskId"]),
    _tool("migrateV1Project", "显式把旧 ProjectDocument V1 转换为 DirectorDocument V2", {}, []),
    _tool("listHyperFramesEffects", "列出可供 AI 导演选择的 HyperFrames 转场与目标动效目录及选择规则", {}, []),
]
