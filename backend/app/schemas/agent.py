"""V1.5 Agent API schema。"""

from typing import Any, Literal

from pydantic import BaseModel, Field


class AgentRunCreate(BaseModel):
    message: str = Field(min_length=1, max_length=8000)
    project_id: str | None = None
    client_request_id: str = Field(min_length=4, max_length=80)
    aspect: Literal["16:9", "9:16", "1:1"] = "16:9"
    theme: str = Field(default="商务", max_length=50)
    template: str | None = None
    context: str | None = None


class AgentToolResponse(BaseModel):
    action: Literal["submit", "confirm", "revise", "accept", "ignore"]
    value: Any = None


class AgentRetryRequest(BaseModel):
    tool_call_id: str | None = None
