from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from platform_services.harness.codex.schemas import (
    CodexChatRequest,
    CodexChatResponse,
    CodexCommandRequest,
    CodexCommandResponse,
    CodexGoalResponse,
    CodexMessageListResponse,
    CodexSessionCreateRequest,
    CodexSessionListResponse,
    CodexSessionResponse,
)
import platform_services.harness.codex.service as service
from platform_services.harness.codex.session import CodexServiceError


def create_adapter_router(auth_dependency) -> APIRouter:
    adapter_router = APIRouter()

    @adapter_router.get("/sessions", response_model=CodexSessionListResponse)
    def list_codex_sessions(
        space_id: str | None = Query(default=None),
        agent_id: str | None = Query(default=None),
        current_user: dict = Depends(auth_dependency),
    ):
        return service.list_sessions(owner_id=current_user["id"], space_id=space_id, agent_id=agent_id)

    @adapter_router.post("/sessions", response_model=CodexSessionResponse)
    def create_codex_session(request: CodexSessionCreateRequest, current_user: dict = Depends(auth_dependency)):
        return _call_service(lambda: service.create_session(current_user["id"], request))

    @adapter_router.delete("/sessions/{session_id}")
    def end_codex_session(session_id: str, current_user: dict = Depends(auth_dependency)):
        return service.end_session(current_user["id"], session_id)

    @adapter_router.get("/sessions/{session_id}/messages", response_model=CodexMessageListResponse)
    def list_codex_session_messages(session_id: str, current_user: dict = Depends(auth_dependency)):
        return _call_service(lambda: service.list_messages(current_user["id"], session_id))

    @adapter_router.get("/sessions/{session_id}/goal", response_model=CodexGoalResponse)
    def read_codex_session_goal(session_id: str, current_user: dict = Depends(auth_dependency)):
        return _call_service(lambda: service.read_goal(current_user["id"], session_id))

    @adapter_router.post("/sessions/{session_id}/messages", response_model=CodexChatResponse, response_model_exclude_none=True)
    def chat_with_codex_session(
        session_id: str,
        request: CodexChatRequest,
        current_user: dict = Depends(auth_dependency),
    ):
        return _call_service(lambda: service.send_message(current_user["id"], session_id, request))

    @adapter_router.post("/sessions/{session_id}/messages/stream")
    def stream_chat_with_codex_session(
        session_id: str,
        request: CodexChatRequest,
        current_user: dict = Depends(auth_dependency),
    ):
        stream = _call_service(lambda: service.stream_message(current_user["id"], session_id, request))
        return StreamingResponse(
            stream,
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
            },
        )

    @adapter_router.post("/sessions/{session_id}/commands", response_model=CodexCommandResponse)
    def run_codex_session_command(
        session_id: str,
        request: CodexCommandRequest,
        current_user: dict = Depends(auth_dependency),
    ):
        return _call_service(lambda: service.run_command(current_user["id"], session_id, request))

    return adapter_router


def _call_service(callback):
    try:
        return callback()
    except CodexServiceError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(error)) from error
