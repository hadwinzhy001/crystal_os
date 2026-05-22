from platform_services.harness.codex.chat import run_chat, stream_chat
from platform_services.harness.codex.commands import dispatch_command, is_command_message
from platform_services.harness.codex.schemas import (
    CodexChatRequest,
    CodexChatResponse,
    CodexCommandRequest,
    CodexCommandResponse,
    CodexSessionCreateRequest,
    CodexSessionListResponse,
    CodexSessionResponse,
)
from platform_services.harness.codex.session import CodexServiceError, codex_session_manager


def _session_response(session, running: bool = True) -> CodexSessionResponse:
    return CodexSessionResponse(
        id=session.id,
        space_id=session.space_id,
        agent_id=session.agent_id,
        thread_id=session.thread_id,
        workspace_path=session.workspace_path,
        title=session.title,
        created_at=session.created_at,
        updated_at=session.updated_at,
        running=running,
    )


def list_sessions(*, space_id: str | None = None, agent_id: str | None = None) -> CodexSessionListResponse:
    client_running, _ = codex_session_manager.session_status()
    sessions = codex_session_manager.list_sessions(space_id=space_id, agent_id=agent_id)
    return CodexSessionListResponse(
        client_running=client_running,
        runtime_version=codex_session_manager.runtime_version(),
        sessions=[_session_response(session, running=client_running) for session in sessions],
    )


def create_session(request: CodexSessionCreateRequest) -> CodexSessionResponse:
    session = codex_session_manager.create_session(
        space_id=request.space_id,
        agent_id=request.agent_id,
        title=request.title,
    )
    return _session_response(session)


def end_session(session_id: str) -> dict[str, bool]:
    codex_session_manager.end_session(session_id)
    return {"ended": True}


def send_message(session_id: str, request: CodexChatRequest) -> CodexChatResponse:
    if is_command_message(request.message):
        raise CodexServiceError("Slash commands must use the session command endpoint.")

    result = run_chat(
        codex_session_manager,
        session_id=session_id,
        message=request.message,
        skill_names=request.skill_names,
        approval_mode=request.approval_mode,
    )
    return CodexChatResponse(**result.payload)


def stream_message(session_id: str, request: CodexChatRequest):
    if is_command_message(request.message):
        raise CodexServiceError("Slash commands must use the session command endpoint.")

    return stream_chat(
        codex_session_manager,
        session_id=session_id,
        message=request.message,
        skill_names=request.skill_names,
        approval_mode=request.approval_mode,
    )


def run_command(session_id: str, request: CodexCommandRequest) -> CodexCommandResponse:
    if not is_command_message(request.command):
        raise CodexServiceError("Command endpoint only accepts slash commands.")

    payload = dispatch_command(
        codex_session_manager,
        session_id=session_id,
        message=request.command,
    )
    return CodexCommandResponse(command=payload["command"], result=payload["result"])
