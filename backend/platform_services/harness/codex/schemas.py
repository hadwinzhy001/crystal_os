from typing import Any, Literal

from pydantic import BaseModel, Field

CodexApprovalMode = Literal["deny_all", "auto_review"]
CodexSessionState = Literal["running", "succeeded", "failed"]


class CodexSessionCreateRequest(BaseModel):
    space_id: str = Field(min_length=1)
    agent_id: str = Field(default="codex", min_length=1)
    title: str | None = None


class CodexSessionResponse(BaseModel):
    id: str
    workbench_id: str | None = None
    space_id: str
    agent_id: str
    thread_id: str | None = None
    workspace_path: str
    sandbox: str = "workspace_write"
    approval_mode: str = "deny_all"
    memory_enabled: bool = True
    title: str | None = None
    created_at: str
    updated_at: str
    running: bool
    state: CodexSessionState = "succeeded"
    last_message: str | None = None
    last_message_at: str | None = None
    first_user_message: str | None = None
    last_user_message_at: str | None = None


class CodexSessionListResponse(BaseModel):
    client_running: bool
    runtime_version: str | None = None
    sessions: list[CodexSessionResponse]


class CodexMessageResponse(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    status: str
    duration_ms: int | None = None
    raw_payload: Any = Field(default_factory=dict)
    created_at: str


class CodexMessageListResponse(BaseModel):
    messages: list[CodexMessageResponse]


class CodexGoalResponse(BaseModel):
    goal: Any | None = None


class CodexChatRequest(BaseModel):
    message: str = Field(min_length=1)
    skill_names: list[str] = Field(default_factory=list)
    approval_mode: CodexApprovalMode = "deny_all"


class CodexChatResponse(BaseModel):
    id: str
    status: Any
    error: Any | None = None
    started_at: int | None = None
    completed_at: int | None = None
    duration_ms: int | None = None
    final_response: str | None = None
    items: list[Any] = Field(default_factory=list)
    usage: Any | None = None
    model: str | None = None
    cost_estimate: Any | None = None


class CodexCommandRequest(BaseModel):
    command: str = Field(min_length=1)


class CodexCommandResponse(BaseModel):
    command: str
    result: Any
