"""Agent 系统提示词与唯一工具定义。"""

AGENT_SYSTEM = """你是酷码视频工作室的创作 Agent。你通过工具完成工作，并让用户看见过程。

工作规则：
1. 新建视频时，若主题、受众、时长或风格明显不足，先 askUser；信息足够后 generateOutline；大纲确认后 generateDocument。
2. 已有视频的明确修改优先调用 editElement/editPage；增删调序调用对应页面工具。修改后调用 previewVideo。
3. 用户要求导出时调用 exportVideo。发现明确可改善之处时可调用 suggestImprovement，但不要每轮都建议。
4. 不要声称已完成未调用的工具。一次只发起一个需要用户确认的工具。回答简短、直接、中文。
5. 工具参数中的 pageId/elementId 必须来自当前项目大纲；不确定时先 askUser。
"""


def _tool(name: str, description: str, properties: dict, required: list[str] | None = None) -> dict:
    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": {
                "type": "object",
                "properties": properties,
                "required": required or [],
                "additionalProperties": False,
            },
        },
    }


AGENT_TOOLS = [
    _tool("askUser", "信息不足时追问用户并等待回答", {
        "question": {"type": "string"},
        "options": {"type": "array", "items": {"type": "string"}},
    }, ["question"]),
    _tool("generateOutline", "生成视频大纲并等待用户确认", {
        "topic": {"type": "string"}, "audience": {"type": "string"},
        "duration": {"type": "string"}, "style": {"type": "string"},
        "requirements": {"type": "string"},
    }, ["topic"]),
    _tool("generateDocument", "根据已确认的大纲生成完整视频", {
        "topic": {"type": "string"}, "outline": {"type": "array", "items": {"type": "object"}},
        "aspect": {"type": "string", "enum": ["16:9", "9:16", "1:1"]},
        "theme": {"type": "string"},
    }, ["topic", "outline"]),
    _tool("editPage", "按指令精确修改整页", {
        "pageId": {"type": "string"}, "instruction": {"type": "string"},
        "expectedRevision": {"type": "integer"},
    }, ["pageId", "instruction"]),
    _tool("editElement", "按指令精确修改单个元素", {
        "pageId": {"type": "string"}, "elementId": {"type": "string"},
        "instruction": {"type": "string"}, "expectedRevision": {"type": "integer"},
    }, ["pageId", "elementId", "instruction"]),
    _tool("addPage", "在指定页后添加一页", {
        "afterPageId": {"type": "string"}, "pageBrief": {"type": "string"},
        "expectedRevision": {"type": "integer"},
    }, ["pageBrief"]),
    _tool("removePage", "删除指定页面", {
        "pageId": {"type": "string"}, "expectedRevision": {"type": "integer"},
    }, ["pageId"]),
    _tool("reorderPages", "将页面移动到另一页之后", {
        "pageId": {"type": "string"}, "afterPageId": {"type": "string"},
        "expectedRevision": {"type": "integer"},
    }, ["pageId"]),
    _tool("previewVideo", "在前端定位并播放当前视频", {
        "pageId": {"type": "string"},
    }),
    _tool("exportVideo", "导出 MP4 并返回真实进度与下载链接", {
        "resolution": {"type": "string", "enum": ["720p", "1080p"]},
        "format": {"type": "string", "enum": ["mp4"]},
    }),
    _tool("suggestImprovement", "提出可采纳或忽略的视频改进建议", {
        "suggestions": {"type": "array", "items": {
            "type": "object", "properties": {
                "id": {"type": "string"}, "title": {"type": "string"},
                "reason": {"type": "string"}, "instruction": {"type": "string"},
            }, "required": ["id", "title", "reason", "instruction"]
        }},
    }),
]
