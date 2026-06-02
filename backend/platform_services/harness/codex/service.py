from platform_services.harness.codex.chat import run_chat, stream_chat
from platform_services.harness.codex.commands import dispatch_command, is_command_message
from platform_services.harness.codex.schemas import (
    CodexChatRequest,
    CodexChatResponse,
    CodexCommandRequest,
    CodexCommandResponse,
    CodexGoalResponse,
    CodexMessageListResponse,
    CodexMessageResponse,
    CodexSessionCreateRequest,
    CodexSessionListResponse,
    CodexSessionResponse,
)
from platform_services.harness.codex.session import CodexServiceError, codex_session_manager
from platform_services.harness.codex import store


def _session_state(session, running: bool) -> str:
    if running:
        return "running"
    if session.last_message_role == "error" or session.last_message_status == "failed":
        return "failed"
    return "succeeded"


def _session_response(session, running: bool = False) -> CodexSessionResponse:
    return CodexSessionResponse(
        id=session.id,
        workbench_id=session.workbench_id,
        space_id=session.space_id,
        agent_id=session.agent_id,
        thread_id=session.thread_id,
        workspace_path=session.workspace_path,
        sandbox=session.sandbox,
        approval_mode=session.approval_mode,
        memory_enabled=session.memory_enabled,
        title=session.title,
        created_at=session.created_at,
        updated_at=session.updated_at,
        running=running,
        state=_session_state(session, running),
        last_message=session.last_message_content,
        last_message_at=session.last_message_at,
        first_user_message=session.first_user_message_content,
        last_user_message_at=session.last_user_message_at,
    )


def list_sessions(*, owner_id: str, space_id: str | None = None, agent_id: str | None = None) -> CodexSessionListResponse:
    client_running, active_session_ids = codex_session_manager.session_status(owner_id)
    sessions = codex_session_manager.list_sessions(owner_id=owner_id, space_id=space_id, agent_id=agent_id)
    return CodexSessionListResponse(
        client_running=client_running,
        runtime_version=codex_session_manager.runtime_version(),
        sessions=[_session_response(session, running=session.id in active_session_ids) for session in sessions],
    )


def create_session(owner_id: str, request: CodexSessionCreateRequest) -> CodexSessionResponse:
    session = codex_session_manager.create_session(
        owner_id=owner_id,
        space_id=request.space_id,
        agent_id=request.agent_id,
        title=request.title,
    )
    return _session_response(session)


def end_session(owner_id: str, session_id: str) -> dict[str, bool]:
    codex_session_manager.end_session(owner_id=owner_id, session_id=session_id)
    return {"ended": True}


def list_messages(owner_id: str, session_id: str) -> CodexMessageListResponse:
    session = codex_session_manager.get_session(owner_id, session_id)
    messages = store.list_messages(owner_id, session.workbench_id)
    return CodexMessageListResponse(messages=[
        CodexMessageResponse(
            id=message["id"],
            session_id=session.id,
            role=message["role"],
            content=message["content"],
            status=message["status"],
            duration_ms=message["duration_ms"],
            raw_payload=message["raw_payload"],
            created_at=message["created_at"],
        )
        for message in messages
    ])


def read_goal(owner_id: str, session_id: str) -> CodexGoalResponse:
    payload = codex_session_manager.read_session_goal(owner_id, session_id)
    return CodexGoalResponse(goal=payload.get("goal") if isinstance(payload, dict) else None)


def send_message(owner_id: str, session_id: str, request: CodexChatRequest) -> CodexChatResponse:
    if is_command_message(request.message):
        raise CodexServiceError("Slash commands must use the session command endpoint.")

    result = run_chat(
        codex_session_manager,
        owner_id=owner_id,
        session_id=session_id,
        message=request.message,
        skill_names=request.skill_names,
        approval_mode=request.approval_mode,
    )
    return CodexChatResponse(**result.payload)


def stream_message(owner_id: str, session_id: str, request: CodexChatRequest):
    if is_command_message(request.message):
        raise CodexServiceError("Slash commands must use the session command endpoint.")

    return stream_chat(
        codex_session_manager,
        owner_id=owner_id,
        session_id=session_id,
        message=request.message,
        skill_names=request.skill_names,
        approval_mode=request.approval_mode,
    )


def run_command(owner_id: str, session_id: str, request: CodexCommandRequest) -> CodexCommandResponse:
    if not is_command_message(request.command):
        raise CodexServiceError("Command endpoint only accepts slash commands.")

    payload = dispatch_command(
        codex_session_manager,
        owner_id=owner_id,
        session_id=session_id,
        message=request.command,
    )
    return CodexCommandResponse(command=payload["command"], result=payload["result"])
