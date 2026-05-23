from dataclasses import asdict, dataclass, is_dataclass
from enum import Enum
import json
import queue
import threading
from typing import Any

from openai_codex import SkillInput, TextInput

from platform_services.harness.codex.schemas import CodexApprovalMode
from platform_services.harness.codex.session import CodexServiceError


@dataclass(frozen=True)
class CodexChatResult:
    """一次 Codex 对话的结果，用于 router 组装响应。"""

    payload: dict[str, Any]
    duration_ms: int | None


def run_chat(
    session_manager,
    *,
    session_id: str,
    message: str,
    skill_names: list[str],
    approval_mode: CodexApprovalMode,
) -> CodexChatResult:
    """向指定 Harness session 发送一轮消息。"""
    # Chat 层只负责把用户请求翻译成 SDK inputs；session/thread 细节留给 manager。
    session = session_manager.get_session(session_id)
    inputs = _build_inputs(session_manager, session.space_id, message, skill_names)
    run_result = session_manager.run_thread(
        session_id=session_id,
        inputs=inputs,
        approval_mode=approval_mode,
    )
    payload = _sdk_result_payload(run_result.result)
    payload["duration_ms"] = run_result.duration_ms
    return CodexChatResult(
        payload=payload,
        duration_ms=run_result.duration_ms,
    )


def stream_chat(
    session_manager,
    *,
    session_id: str,
    message: str,
    skill_names: list[str],
    approval_mode: CodexApprovalMode,
):
    """向指定 Harness session 发送一轮消息，并以 SSE 形式流式输出 SDK notifications。"""
    session = session_manager.get_session(session_id)
    inputs = _build_inputs(session_manager, session.space_id, message, skill_names)
    return _stream_chat_events(
        session_manager,
        session_id=session_id,
        inputs=inputs,
        approval_mode=approval_mode,
    )


def _stream_chat_events(
    session_manager,
    *,
    session_id: str,
    inputs: list[Any],
    approval_mode: CodexApprovalMode,
):
    try:
        stream = session_manager.stream_thread(
            session_id=session_id,
            inputs=inputs,
            approval_mode=approval_mode,
        )
        for event in _iter_with_heartbeat(stream):
            if event is _HEARTBEAT:
                yield _sse_comment("keep-alive")
                continue
            if isinstance(event, dict) and "duration_ms" in event:
                yield _sse("duration", event)
            else:
                yield _sse("notification", _to_serializable(event))
    except CodexServiceError as error:
        yield _sse("error", {"message": str(error)})
    except Exception as error:
        yield _sse("error", {"message": str(error)})


_HEARTBEAT = object()
_DONE = object()


def _iter_with_heartbeat(events, *, interval_seconds: int = 15):
    """Keep SSE connections active while the SDK blocks inside long tool calls."""
    event_queue: queue.Queue[tuple[str, Any]] = queue.Queue()

    def produce() -> None:
        try:
            for event in events:
                event_queue.put(("event", event))
        except Exception as error:
            event_queue.put(("error", error))
        finally:
            event_queue.put(("done", _DONE))

    threading.Thread(target=produce, daemon=True).start()

    while True:
        try:
            kind, value = event_queue.get(timeout=interval_seconds)
        except queue.Empty:
            yield _HEARTBEAT
            continue

        if kind == "event":
            yield value
            continue
        if kind == "error":
            raise value
        if kind == "done":
            break


def _build_inputs(
    session_manager,
    space_id: str,
    message: str,
    skill_names: list[str],
):
    inputs = []
    for raw_name in skill_names:
        skill = session_manager.resolve_skill(space_id, raw_name)
        inputs.append(SkillInput(name=skill.name, path=str(skill.path)))

    inputs.append(TextInput(text=message.strip()))
    return inputs


def _sdk_result_payload(result: Any) -> dict[str, Any]:
    if is_dataclass(result):
        return _to_serializable(asdict(result))
    model_dump = getattr(result, "model_dump", None)
    if callable(model_dump):
        return _to_serializable(model_dump())
    if isinstance(result, dict):
        return _to_serializable(result)
    return {"result": _to_serializable(result)}


def _to_serializable(value: Any) -> Any:
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, Enum):
        return value.value
    model_dump = getattr(value, "model_dump", None)
    if callable(model_dump):
        return _to_serializable(model_dump())
    if isinstance(value, dict):
        return {str(key): _to_serializable(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_to_serializable(item) for item in value]
    if is_dataclass(value):
        return _to_serializable(asdict(value))
    return str(value)


def _sse(event: str, data: Any) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _sse_comment(text: str) -> str:
    return f": {text}\n\n"
