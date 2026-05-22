from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from app.auth import get_current_user
from harness.codex.chat import run_chat, stream_chat
from harness.codex.commands import dispatch_command, is_command_message
from harness.codex.schemas import (
    CodexChatRequest,
    CodexChatResponse,
    CodexCommandRequest,
    CodexCommandResponse,
    CodexSessionCreateRequest,
    CodexSessionListResponse,
    CodexSessionResponse,
)
from harness.codex.session import CodexServiceError, codex_session_manager

router = APIRouter(prefix="/codex", tags=["codex"])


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


@router.get("/sessions", response_model=CodexSessionListResponse)
def list_codex_sessions(
    space_id: str | None = Query(default=None),
    agent_id: str | None = Query(default=None),
    current_user: dict = Depends(get_current_user),
):
    client_running, _ = codex_session_manager.session_status()
    sessions = codex_session_manager.list_sessions(space_id=space_id, agent_id=agent_id)
    return CodexSessionListResponse(
        client_running=client_running,
        codex_version=codex_session_manager.codex_version(),
        sessions=[_session_response(session, running=client_running) for session in sessions],
    )


@router.post("/sessions", response_model=CodexSessionResponse)
def create_codex_session(request: CodexSessionCreateRequest, current_user: dict = Depends(get_current_user)):
    try:
        session = codex_session_manager.create_session(
            space_id=request.space_id,
            agent_id=request.agent_id,
            title=request.title,
        )
    except CodexServiceError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(error)) from error
    return _session_response(session)


@router.delete("/sessions/{session_id}")
def end_codex_session(session_id: str, current_user: dict = Depends(get_current_user)):
    codex_session_manager.end_session(session_id)
    return {"ended": True}


@router.post("/sessions/{session_id}/messages", response_model=CodexChatResponse, response_model_exclude_none=True)
def chat_with_codex_session(
    session_id: str,
    request: CodexChatRequest,
    current_user: dict = Depends(get_current_user),
):
    if is_command_message(request.message):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Slash commands must use the session command endpoint.",
        )

    try:
        result = run_chat(
            codex_session_manager,
            session_id=session_id,
            message=request.message,
            skill_names=request.skill_names,
            approval_mode=request.approval_mode,
        )
    except CodexServiceError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(error)) from error

    return CodexChatResponse(**result.payload)


@router.post("/sessions/{session_id}/messages/stream")
def stream_chat_with_codex_session(
    session_id: str,
    request: CodexChatRequest,
    current_user: dict = Depends(get_current_user),
):
    if is_command_message(request.message):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Slash commands must use the session command endpoint.",
        )

    try:
        stream = stream_chat(
            codex_session_manager,
            session_id=session_id,
            message=request.message,
            skill_names=request.skill_names,
            approval_mode=request.approval_mode,
        )
    except CodexServiceError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(error)) from error

    return StreamingResponse(stream, media_type="text/event-stream")


@router.post("/sessions/{session_id}/commands", response_model=CodexCommandResponse)
def run_codex_session_command(
    session_id: str,
    request: CodexCommandRequest,
    current_user: dict = Depends(get_current_user),
):
    if not is_command_message(request.command):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Command endpoint only accepts slash commands.",
        )

    try:
        payload = dispatch_command(
            codex_session_manager,
            session_id=session_id,
            message=request.command,
        )
    except CodexServiceError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(error)) from error
    return CodexCommandResponse(command=payload["command"], result=payload["result"])
