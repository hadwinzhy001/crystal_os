from dataclasses import asdict, dataclass, is_dataclass
from enum import Enum
import json
import queue
import threading
from typing import Any

from openai_codex import SkillInput, TextInput

from platform_services.harness.codex.schemas import CodexApprovalMode
from platform_services.harness.codex import store
from platform_services.harness.codex.session import CodexServiceError
from platform_services.model_pricing import attach_cost_estimate


@dataclass(frozen=True)
class CodexChatResult:
    """一次 Codex 对话的结果，用于 router 组装响应。"""

    payload: dict[str, Any]
    duration_ms: int | None


def run_chat(
    session_manager,
    *,
    owner_id: str,
    session_id: str,
    message: str,
    skill_names: list[str],
    approval_mode: CodexApprovalMode,
) -> CodexChatResult:
    """向指定 Harness session 发送一轮消息。"""
    # Chat 层只负责把用户请求翻译成 SDK inputs；session/thread 细节留给 manager。
    session = session_manager.get_session(owner_id, session_id)
    session_manager.record_message(owner_id=owner_id, session_id=session_id, role="user", content=message.strip())
    inputs = _build_inputs(session_manager, owner_id, session.space_id, message, skill_names)
    recovery_inputs = _build_recovery_inputs(session_manager, session, owner_id, skill_names)
    run_result = session_manager.run_thread(
        owner_id=owner_id,
        session_id=session_id,
        inputs=inputs,
        recovery_inputs=recovery_inputs,
        approval_mode=approval_mode,
    )
    payload = _sdk_result_payload(run_result.result)
    payload["duration_ms"] = run_result.duration_ms
    payload["model"] = run_result.model
    attach_cost_estimate(payload, provider="openai", model=run_result.model)
    session_manager.record_message(
        owner_id=owner_id,
        session_id=session_id,
        role="assistant",
        content=_final_response_from_payload(payload),
        duration_ms=run_result.duration_ms,
        raw_payload=payload,
    )
    return CodexChatResult(
        payload=payload,
        duration_ms=run_result.duration_ms,
    )


def stream_chat(
    session_manager,
    *,
    owner_id: str,
    session_id: str,
    message: str,
    skill_names: list[str],
    approval_mode: CodexApprovalMode,
):
    """向指定 Harness session 发送一轮消息，并以 SSE 形式流式输出 SDK notifications。"""
    session = session_manager.get_session(owner_id, session_id)
    session_manager.record_message(owner_id=owner_id, session_id=session_id, role="user", content=message.strip())
    inputs = _build_inputs(session_manager, owner_id, session.space_id, message, skill_names)
    recovery_inputs = _build_recovery_inputs(session_manager, session, owner_id, skill_names)
    return _stream_chat_events(
        session_manager,
        owner_id=owner_id,
        session_id=session_id,
        inputs=inputs,
        recovery_inputs=recovery_inputs,
        approval_mode=approval_mode,
    )


def _stream_chat_events(
    session_manager,
    *,
    owner_id: str,
    session_id: str,
    inputs: list[Any],
    recovery_inputs: list[Any] | None,
    approval_mode: CodexApprovalMode,
):
    events: list[Any] = []
    final_response = ""
    duration_ms: int | None = None
    model: str | None = None
    try:
        stream = session_manager.stream_thread(
            owner_id=owner_id,
            session_id=session_id,
            inputs=inputs,
            recovery_inputs=recovery_inputs,
            approval_mode=approval_mode,
        )
        for event in _iter_with_heartbeat(stream):
            if event is _HEARTBEAT:
                yield _sse_comment("keep-alive")
                continue
            if isinstance(event, dict) and "model" in event and "duration_ms" not in event:
                model = event.get("model")
                continue
            if isinstance(event, dict) and "duration_ms" in event:
                duration_ms = event.get("duration_ms")
                model = event.get("model") or model
                duration_payload = {"events": events, "model": model}
                attach_cost_estimate(duration_payload, provider="openai", model=model)
                if duration_payload.get("cost_estimate"):
                    event["cost_estimate"] = duration_payload["cost_estimate"]
                yield _sse("duration", event)
            else:
                payload = _to_serializable(event)
                _attach_model_to_usage_event(payload, model)
                events.append(payload)
                final_response = _final_response_from_stream_event(payload) or final_response
                yield _sse("notification", payload)
        raw_payload = {"events": events, "model": model}
        attach_cost_estimate(raw_payload, provider="openai", model=model)
        session_manager.record_message(
            owner_id=owner_id,
            session_id=session_id,
            role="assistant",
            content=final_response,
            duration_ms=duration_ms,
            raw_payload=raw_payload,
        )
    except CodexServiceError as error:
        session_manager.record_message(owner_id=owner_id, session_id=session_id, role="error", content=str(error), status="failed")
        yield _sse("error", {"message": str(error)})
    except Exception as error:
        session_manager.record_message(owner_id=owner_id, session_id=session_id, role="error", content=str(error), status="failed")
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
    owner_id: str,
    space_id: str,
    message: str,
    skill_names: list[str],
):
    inputs = []
    for raw_name in skill_names:
        skill = session_manager.resolve_skill(owner_id, space_id, raw_name)
        inputs.append(SkillInput(name=skill.name, path=str(skill.path)))

    inputs.append(TextInput(text=message.strip()))
    return inputs


def _build_recovery_inputs(session_manager, session, owner_id: str, skill_names: list[str]) -> list[Any]:
    inputs = []
    for raw_name in skill_names:
        skill = session_manager.resolve_skill(owner_id, session.space_id, raw_name)
        inputs.append(SkillInput(name=skill.name, path=str(skill.path)))

    messages = store.list_messages(owner_id, session.workbench_id)
    lines = []
    for message in messages[-24:]:
        role = message.get("role")
        content = str(message.get("content") or "").strip()
        if role not in {"user", "assistant"} or not content:
            continue
        label = "User" if role == "user" else "Assistant"
        lines.append(f"{label}: {_truncate_context_text(content)}")

    transcript = "\n\n".join(lines)
    inputs.append(TextInput(text=(
        "The underlying Codex thread for this Crystal OS workbench session was recreated, "
        "so the persisted transcript is provided as context. Continue the conversation by "
        "answering the latest user message in the transcript.\n\n"
        f"{transcript}"
    ).strip()))
    return inputs


def _truncate_context_text(value: str, max_length: int = 6000) -> str:
    if len(value) <= max_length:
        return value
    return f"{value[:max_length]}\n...[truncated]"


def _sdk_result_payload(result: Any) -> dict[str, Any]:
    if is_dataclass(result):
        return _to_serializable(asdict(result))
    model_dump = getattr(result, "model_dump", None)
    if callable(model_dump):
        return _to_serializable(model_dump())
    if isinstance(result, dict):
        return _to_serializable(result)
    return {"result": _to_serializable(result)}


def _final_response_from_payload(payload: dict[str, Any]) -> str:
    final_response = payload.get("final_response")
    if isinstance(final_response, str):
        return final_response

    for item in reversed(payload.get("items") or []):
        if not isinstance(item, dict):
            continue
        text = item.get("text") or item.get("content")
        if isinstance(text, str) and text.strip():
            return text
    return ""


def _final_response_from_stream_event(event: dict[str, Any]) -> str:
    if not isinstance(event, dict):
        return ""
    method = event.get("method")
    payload = event.get("payload") if isinstance(event.get("payload"), dict) else {}
    item = payload.get("item") if isinstance(payload.get("item"), dict) else {}
    if method == "item/completed" and item.get("type") == "agentMessage":
        text = item.get("text")
        return text if isinstance(text, str) else ""
    return ""


def _attach_model_to_usage_event(event: dict[str, Any], model: str | None) -> None:
    if event.get("method") != "thread/tokenUsage/updated":
        return
    payload = event.get("payload")
    if isinstance(payload, dict) and model:
        payload["model"] = model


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
