import os
import re
import subprocess
import threading
from dataclasses import dataclass
from pathlib import Path
from time import monotonic
from typing import Any

from openai_codex import AppServerConfig, ApprovalMode, Codex

from core.config import CODEX_BIN, CODEX_SDK_MODEL, WORKSPACE_ROOT
from platform_services.harness.codex.schemas import CodexApprovalMode
from platform_services.harness.codex import store
from platform_services.workspace import slugify_space_name


class CodexServiceError(RuntimeError):
    """Harness chat 服务层可预期错误，路由层会转换成 HTTP 错误。"""

    pass


@dataclass(frozen=True)
class CodexSession:
    """后端内存中的 Codex 会话元数据。"""

    workbench_id: str
    id: str
    owner_id: str
    space_id: str
    agent_id: str
    thread_id: str | None
    workspace_path: str
    title: str | None
    created_at: str
    updated_at: str
    last_message_role: str | None = None
    last_message_status: str | None = None
    last_message_content: str | None = None
    last_message_at: str | None = None


@dataclass(frozen=True)
class CodexSkill:
    """已校验并解析到文件路径的 Codex skill。"""

    name: str
    path: Path


@dataclass(frozen=True)
class CodexThreadRunResult:
    """一次 Codex thread.run 的 session 结果。"""

    session: CodexSession
    result: Any
    duration_ms: int
    model: str


class CodexSessionManager:
    """管理默认 SDK client，以及 Crystal OS session 到底层 thread 的映射。"""

    def __init__(self) -> None:
        # 只保护本服务维护的内存状态；SDK 自己负责 app-server request/stream 并发路由。
        self._lock = threading.RLock()
        self._codex = None
        self._active_session_ids: set[str] = set()
        self._running_session_ids: set[str] = set()

    def session_status(self) -> tuple[bool, set[str]]:
        """返回 SDK client 是否已初始化，以及当前正在执行中的 Codex session ID。"""
        with self._lock:
            return self._codex is not None, set(self._running_session_ids)

    def runtime_version(self) -> str | None:
        """返回底层 CLI 版本号。"""
        try:
            result = subprocess.run(
                [CODEX_BIN.strip() or "codex", "--version"],
                capture_output=True,
                text=True,
                check=True,
                timeout=3,
            )
            return result.stdout.strip() or None
        except Exception:
            return None

    def list_sessions(self, *, owner_id: str, space_id: str | None = None, agent_id: str | None = None) -> list[CodexSession]:
        """按 owner/space/agent 查询持久化 Workbench sessions。"""
        return [_session_from_record(record) for record in store.list_sessions(owner_id, space_id=space_id, agent_id=agent_id)]

    def create_session(self, *, owner_id: str, space_id: str, agent_id: str = "codex", title: str | None = None) -> CodexSession:
        """创建一个持久化 Harness session，并立即绑定底层 Codex thread id。"""
        with self._lock:
            self._ensure_client()
            workspace = self.get_or_create_workspace(space_id)
            model = self._current_model_unlocked()
            thread = self._codex.thread_start(
                model=model,
                cwd=str(workspace),
                approval_mode=ApprovalMode.deny_all,
            )
            record = store.create_session(
                owner_id=owner_id,
                space_id=space_id,
                agent_id=agent_id.strip() or "codex",
                title=title.strip() if title and title.strip() else None,
                workspace_path=str(workspace),
                thread_id=thread.id,
            )
            session = _session_from_record(record)
            self._active_session_ids.add(session.id)
            return session

    def get_session(self, owner_id: str, session_id: str) -> CodexSession:
        with self._lock:
            record = store.get_session(owner_id, session_id)
            if record is None:
                raise CodexServiceError(f"Harness session not found: {session_id}")
            session = _session_from_record(record)
            self._active_session_ids.add(session.id)
            return session

    def preload_client(self) -> None:
        """在后端启动阶段加载默认 SDK client，避免首条消息承担 client 冷启动耗时。"""
        with self._lock:
            self._ensure_client()

    def run_thread(
        self,
        *,
        owner_id: str,
        session_id: str,
        inputs: list[Any],
        recovery_inputs: list[Any] | None = None,
        approval_mode: CodexApprovalMode,
    ) -> CodexThreadRunResult:
        """向指定 session 的 thread 发送 inputs，并返回 SDK 原始结果。"""
        with self._lock:
            self._ensure_client()
            session = self.get_session(owner_id, session_id)
            workspace = Path(session.workspace_path)
            sdk_approval_mode = ApprovalMode.auto_review if approval_mode == "auto_review" else ApprovalMode.deny_all
            run_inputs = inputs
            try:
                thread, model = self._thread_for_session(session, approval_mode=sdk_approval_mode)
            except Exception as error:
                if not self._is_missing_rollout_error(error):
                    raise
                session, thread, model = self._replace_thread_for_session(session, approval_mode=sdk_approval_mode)
                run_inputs = recovery_inputs or inputs
            self._mark_session_running(session)

        started = monotonic()
        try:
            try:
                result = thread.run(
                    run_inputs,
                    cwd=str(workspace),
                    approval_mode=sdk_approval_mode,
                )
            except Exception as error:
                if not self._is_missing_rollout_error(error):
                    raise
                with self._lock:
                    session, thread, model = self._replace_thread_for_session(session, approval_mode=sdk_approval_mode)
                    self._mark_session_running(session)
                result = thread.run(
                    recovery_inputs or inputs,
                    cwd=str(workspace),
                    approval_mode=sdk_approval_mode,
                )
            duration_ms = int((monotonic() - started) * 1000)
            with self._lock:
                self._touch_session(owner_id, session.id)
                session = self.get_session(owner_id, session.id)
                return CodexThreadRunResult(session=session, result=result, duration_ms=duration_ms, model=model)
        finally:
            with self._lock:
                self._mark_session_stopped(session)

    def stream_thread(
        self,
        *,
        owner_id: str,
        session_id: str,
        inputs: list[Any],
        recovery_inputs: list[Any] | None = None,
        approval_mode: CodexApprovalMode,
    ):
        """向指定 session 的 thread 发送 inputs，并流式返回 SDK notifications。"""
        with self._lock:
            self._ensure_client()
            session = self.get_session(owner_id, session_id)
            workspace = Path(session.workspace_path)
            sdk_approval_mode = ApprovalMode.auto_review if approval_mode == "auto_review" else ApprovalMode.deny_all
            turn_inputs = inputs
            try:
                thread, model = self._thread_for_session(session, approval_mode=sdk_approval_mode)
            except Exception as error:
                if not self._is_missing_rollout_error(error):
                    raise
                session, thread, model = self._replace_thread_for_session(session, approval_mode=sdk_approval_mode)
                turn_inputs = recovery_inputs or inputs
            try:
                turn = thread.turn(
                    turn_inputs,
                    cwd=str(workspace),
                    approval_mode=sdk_approval_mode,
                )
            except Exception as error:
                if not self._is_missing_rollout_error(error):
                    raise
                session, thread, model = self._replace_thread_for_session(session, approval_mode=sdk_approval_mode)
                turn = thread.turn(
                    recovery_inputs or inputs,
                    cwd=str(workspace),
                    approval_mode=sdk_approval_mode,
                )
            self._mark_session_running(session)

        started = monotonic()
        try:
            yield {"model": model}
            for event in turn.stream():
                yield event
            duration_ms = int((monotonic() - started) * 1000)
            with self._lock:
                self._touch_session(owner_id, session.id)
            yield {"duration_ms": duration_ms, "model": model}
        finally:
            with self._lock:
                self._mark_session_stopped(session)

    def end_session(self, owner_id: str | None = None, session_id: str | None = None) -> None:
        """结束指定 session；不传 session_id 时仅关闭 SDK client。"""
        with self._lock:
            if session_id is None:
                self._close_client()
                return

            if owner_id is None:
                raise CodexServiceError("owner_id is required to end a session")
            session = self.get_session(owner_id, session_id)
            store.end_session(owner_id, session.workbench_id)
            self._active_session_ids.discard(session.id)
            self._active_session_ids.discard(session.workbench_id)

    def _ensure_client(self) -> None:
        """确保默认 SDK client 已初始化。"""
        if self._codex is not None:
            return

        config_kwargs: dict[str, Any] = {"cwd": str(self.workspace_root())}
        if CODEX_BIN.strip():
            config_kwargs["codex_bin"] = CODEX_BIN.strip()
        config = AppServerConfig(**config_kwargs)
        self._codex = Codex(config=config)

        # 本地开发优先使用挂载的 auth.json；如果注入 OPENAI_API_KEY，则显式登录一次。
        api_key = os.getenv("OPENAI_API_KEY", "").strip()
        if api_key:
            login_api_key = getattr(self._codex, "login_api_key", None)
            if callable(login_api_key):
                login_api_key(api_key)

    def _close_client(self) -> None:
        """关闭默认 SDK client，并清理所有内存 session。"""
        if self._codex is not None:
            self._codex.close()
        self._codex = None
        self._active_session_ids.clear()
        self._running_session_ids.clear()

    def app_server_rpc(self, method: str, params: dict[str, Any] | None = None) -> Any:
        """调用 Codex app-server 原始 RPC；供本地 command 查询状态使用。"""
        with self._lock:
            self._ensure_client()
            client = getattr(self._codex, "_client", None)
            request_raw = getattr(client, "_request_raw", None)
            if not callable(request_raw):
                raise RuntimeError("Harness runtime does not expose app-server raw RPC.")
        return request_raw(method, params or {})

    def account(self, *, refresh_token: bool = False) -> Any:
        with self._lock:
            self._ensure_client()
            codex = self._codex
        return codex.account(refresh_token=refresh_token)

    def models(self, *, include_hidden: bool = False) -> Any:
        with self._lock:
            self._ensure_client()
            codex = self._codex
        return codex.models(include_hidden=include_hidden)

    def current_model(self) -> str:
        """读取 Codex 当前配置的模型；失败时回退到后端默认模型。"""
        with self._lock:
            self._ensure_client()
            return self._current_model_unlocked()

    def read_thread(self, thread_id: str) -> Any:
        with self._lock:
            self._ensure_client()
            codex = self._codex
            thread = codex.thread_resume(thread_id)
        return thread.read()

    def read_session_thread(self, owner_id: str, session_id: str) -> Any:
        with self._lock:
            self._ensure_client()
            session = self.get_session(owner_id, session_id)
            thread, _model = self._thread_for_session(session, approval_mode=ApprovalMode.deny_all)
        return thread.read()

    def read_session_goal(self, owner_id: str, session_id: str) -> Any:
        session = self._goal_session(owner_id, session_id)
        return self.app_server_rpc("thread/goal/get", {"threadId": session.thread_id})

    def set_session_goal(
        self,
        owner_id: str,
        session_id: str,
        *,
        objective: str | None = None,
        status: str | None = None,
        token_budget: int | None = None,
    ) -> Any:
        session = self._goal_session(owner_id, session_id)
        params: dict[str, Any] = {"threadId": session.thread_id}
        if objective is not None:
            params["objective"] = objective
        if status is not None:
            params["status"] = status
        if token_budget is not None:
            params["tokenBudget"] = token_budget
        return self.app_server_rpc("thread/goal/set", params)

    def clear_session_goal(self, owner_id: str, session_id: str) -> Any:
        session = self._goal_session(owner_id, session_id)
        return self.app_server_rpc("thread/goal/clear", {"threadId": session.thread_id})

    def list_threads(self, *, limit: int | None = None, use_state_db_only: bool | None = None) -> Any:
        with self._lock:
            self._ensure_client()
            codex = self._codex
        return codex.thread_list(limit=limit, use_state_db_only=use_state_db_only)

    def _goal_session(self, owner_id: str, session_id: str) -> CodexSession:
        with self._lock:
            self._ensure_client()
            session = self.get_session(owner_id, session_id)
            if session.thread_id:
                return session
            thread, _model = self._thread_for_session(session, approval_mode=ApprovalMode.deny_all)
            updated = self._set_session_thread(owner_id, session.workbench_id, thread.id)
            return updated or session

    def _thread_for_session(self, session: CodexSession, *, approval_mode):
        workspace = Path(session.workspace_path)
        model = self._current_model_unlocked()
        if session.thread_id:
            thread = self._codex.thread_resume(
                session.thread_id,
                model=model,
                cwd=str(workspace),
                approval_mode=approval_mode,
            )
            return thread, model

        thread = self._codex.thread_start(
            model=model,
            cwd=str(workspace),
            approval_mode=approval_mode,
        )
        session = self._set_session_thread(session.owner_id, session.workbench_id, thread.id)
        if session is not None:
            return self._codex.thread_resume(
                session.thread_id,
                model=model,
                cwd=str(workspace),
                approval_mode=approval_mode,
            ), model
        return thread, model

    def _replace_thread_for_session(self, session: CodexSession, *, approval_mode) -> tuple[CodexSession, Any, str]:
        workspace = Path(session.workspace_path)
        model = self._current_model_unlocked()
        old_thread_id = session.thread_id
        thread = self._codex.thread_start(
            model=model,
            cwd=str(workspace),
            approval_mode=approval_mode,
        )
        updated_session = self._set_session_thread(session.owner_id, session.workbench_id, thread.id) or session
        if old_thread_id:
            self._active_session_ids.discard(old_thread_id)
            self._running_session_ids.discard(old_thread_id)
        return updated_session, thread, model

    def _is_missing_rollout_error(self, error: Exception) -> bool:
        message = str(error).lower()
        return "no rollout found for thread id" in message

    def _current_model_unlocked(self) -> str:
        client = getattr(self._codex, "_client", None)
        request_raw = getattr(client, "_request_raw", None)
        if callable(request_raw):
            try:
                config = request_raw("config/read", {})
                values = config.get("config", {}) if isinstance(config, dict) else {}
                model = values.get("model")
                if isinstance(model, str) and model:
                    return model
            except Exception:
                pass
        return CODEX_SDK_MODEL

    def resolve_skill(self, space_id: str, raw_name: str) -> CodexSkill:
        """校验 skill 名称，并按 workspace 规则解析 skill 文件。"""
        with self._lock:
            # 解析前先创建 workspace 目录，保持和 session/chat 的 workspace 语义一致。
            self.get_or_create_workspace(space_id)
            name = self._validate_skill_name(raw_name)
            for candidate in self._skill_candidates(space_id, name):
                if candidate.is_file():
                    return CodexSkill(name=name, path=candidate.resolve())
            raise CodexServiceError(f"Skill not found: {name}")

    def _validate_skill_name(self, name: str) -> str:
        normalized = name.strip()
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,80}", normalized):
            raise CodexServiceError(f"Invalid skill name: {name}")
        return normalized

    def _skill_candidates(self, space_id: str, name: str) -> list[Path]:
        root = self.workspace_root()
        space_slug = slugify_space_name(space_id) or "space"
        return [
            root / "spaces" / space_slug / "skills" / name / "SKILL.md",
            root / "spaces" / "_template" / "skills" / name / "SKILL.md",
            root / "shared" / "skills" / name / "SKILL.md",
        ]

    def _touch_session(self, owner_id: str, session_id: str) -> None:
        session = self.get_session(owner_id, session_id)
        store.touch_session(owner_id, session.workbench_id)

    def _set_session_thread(self, owner_id: str, session_id: str, thread_id: str) -> CodexSession | None:
        record = store.set_session_thread(owner_id, session_id, thread_id)
        session = _session_from_record(record) if record else None
        self._active_session_ids.add(thread_id)
        if session is not None:
            self._active_session_ids.add(session.id)
        return session

    def _mark_session_running(self, session: CodexSession) -> None:
        self._running_session_ids.add(session.id)
        self._running_session_ids.add(session.workbench_id)
        if session.thread_id:
            self._running_session_ids.add(session.thread_id)

    def _mark_session_stopped(self, session: CodexSession) -> None:
        self._running_session_ids.discard(session.id)
        self._running_session_ids.discard(session.workbench_id)
        if session.thread_id:
            self._running_session_ids.discard(session.thread_id)

    def record_message(
        self,
        *,
        owner_id: str,
        session_id: str,
        role: str,
        content: str,
        status: str = "completed",
        duration_ms: int | None = None,
        raw_payload: Any | None = None,
    ) -> dict:
        """保存 Workbench 消息，并刷新 session 保留期。"""
        session = self.get_session(owner_id, session_id)
        message = store.create_message(
            owner_id=owner_id,
            session_id=session.workbench_id,
            role=role,
            content=content,
            status=status,
            duration_ms=duration_ms,
            raw_payload=raw_payload,
        )
        store.touch_session(owner_id, session.workbench_id)
        return message

    def workspace_root(self) -> Path:
        """返回容器内 workspace 根目录。"""
        return Path(WORKSPACE_ROOT).expanduser().resolve()

    def get_or_create_workspace(self, space_id: str) -> Path:
        """按 space 创建或返回 workspace cwd。"""
        root = self.workspace_root()
        if not space_id:
            raise CodexServiceError("space_id is required for space workspace")

        space_slug = slugify_space_name(space_id) or "space"
        workspace = root / "spaces" / space_slug
        for child in ("context", "memory", "skills"):
            (workspace / child).mkdir(parents=True, exist_ok=True)
        return workspace


def _session_from_record(record: dict) -> CodexSession:
    thread_id = record["thread_id"]
    workbench_id = record["id"]
    return CodexSession(
        workbench_id=workbench_id,
        id=workbench_id,
        owner_id=record["owner_id"],
        space_id=record["space_id"],
        agent_id=record["agent_id"],
        thread_id=thread_id,
        workspace_path=record["workspace_path"],
        title=record["title"],
        created_at=record["created_at"],
        updated_at=record["updated_at"],
        last_message_role=record.get("last_message_role"),
        last_message_status=record.get("last_message_status"),
        last_message_content=record.get("last_message_content"),
        last_message_at=record.get("last_message_at"),
    )


codex_session_manager = CodexSessionManager()
