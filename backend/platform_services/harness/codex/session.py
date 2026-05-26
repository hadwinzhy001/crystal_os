import os
import re
import subprocess
import threading
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from time import monotonic
from typing import Any

from openai_codex import AppServerConfig, ApprovalMode, Codex

from core.config import CODEX_BIN, CODEX_SDK_MODEL, WORKSPACE_ROOT
from platform_services.harness.codex.schemas import CodexApprovalMode
from platform_services.workspace import slugify_space_name


class CodexServiceError(RuntimeError):
    """Harness chat 服务层可预期错误，路由层会转换成 HTTP 错误。"""

    pass


@dataclass(frozen=True)
class CodexSession:
    """后端内存中的 Codex 会话元数据。"""

    id: str
    space_id: str
    agent_id: str
    thread_id: str | None
    workspace_path: str
    title: str | None
    created_at: str
    updated_at: str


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


class CodexSessionManager:
    """管理默认 SDK client，以及 Crystal OS session 到底层 thread 的映射。"""

    def __init__(self) -> None:
        # 只保护本服务维护的内存状态；SDK 自己负责 app-server request/stream 并发路由。
        self._lock = threading.RLock()
        self._codex = None
        self._sessions: dict[str, CodexSession] = {}

    def session_status(self) -> tuple[bool, list[CodexSession]]:
        """返回 SDK client 是否已初始化，以及当前内存 session 列表。"""
        with self._lock:
            return self._codex is not None, list(self._sessions.values())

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

    def list_sessions(self, *, space_id: str | None = None, agent_id: str | None = None) -> list[CodexSession]:
        """按 space/agent 过滤当前内存中的 Harness sessions。"""
        with self._lock:
            sessions = list(self._sessions.values())
            if space_id:
                sessions = [session for session in sessions if session.space_id == space_id]
            if agent_id:
                sessions = [session for session in sessions if session.agent_id == agent_id]
            sessions.sort(key=lambda session: session.updated_at, reverse=True)
            return sessions

    def create_session(self, *, space_id: str, agent_id: str = "codex", title: str | None = None) -> CodexSession:
        """为指定 space/agent 创建一个新的 Harness session。"""
        with self._lock:
            workspace = self.get_or_create_workspace(space_id)
            now = _utc_now()
            session = CodexSession(
                id=uuid.uuid4().hex,
                space_id=space_id,
                agent_id=agent_id.strip() or "codex",
                thread_id=None,
                workspace_path=str(workspace),
                title=title.strip() if title and title.strip() else None,
                created_at=now,
                updated_at=now,
            )
            self._sessions[session.id] = session
            return session

    def get_session(self, session_id: str) -> CodexSession:
        with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                raise CodexServiceError(f"Harness session not found: {session_id}")
            return session

    def preload_client(self) -> None:
        """在后端启动阶段加载默认 SDK client，避免首条消息承担 client 冷启动耗时。"""
        with self._lock:
            self._ensure_client()

    def run_thread(
        self,
        *,
        session_id: str,
        inputs: list[Any],
        approval_mode: CodexApprovalMode,
    ) -> CodexThreadRunResult:
        """向指定 session 的 thread 发送 inputs，并返回 SDK 原始结果。"""
        with self._lock:
            self._ensure_client()
            session = self.get_session(session_id)
            workspace = Path(session.workspace_path)
            sdk_approval_mode = ApprovalMode.auto_review if approval_mode == "auto_review" else ApprovalMode.deny_all
            thread = self._thread_for_session(session, approval_mode=sdk_approval_mode)

        started = monotonic()
        result = thread.run(
            inputs,
            cwd=str(workspace),
            approval_mode=sdk_approval_mode,
        )
        duration_ms = int((monotonic() - started) * 1000)
        with self._lock:
            self._touch_session(session.id)
            session = self.get_session(session.id)
            return CodexThreadRunResult(session=session, result=result, duration_ms=duration_ms)

    def stream_thread(
        self,
        *,
        session_id: str,
        inputs: list[Any],
        approval_mode: CodexApprovalMode,
    ):
        """向指定 session 的 thread 发送 inputs，并流式返回 SDK notifications。"""
        with self._lock:
            self._ensure_client()
            session = self.get_session(session_id)
            workspace = Path(session.workspace_path)
            sdk_approval_mode = ApprovalMode.auto_review if approval_mode == "auto_review" else ApprovalMode.deny_all
            thread = self._thread_for_session(session, approval_mode=sdk_approval_mode)
            turn = thread.turn(
                inputs,
                cwd=str(workspace),
                approval_mode=sdk_approval_mode,
            )

        started = monotonic()
        for event in turn.stream():
            yield event
        duration_ms = int((monotonic() - started) * 1000)
        with self._lock:
            self._touch_session(session.id)
        yield {"duration_ms": duration_ms}

    def end_session(self, session_id: str | None = None) -> None:
        """结束指定 session；不传 session_id 时清空所有 session 并关闭 SDK client。"""
        with self._lock:
            if session_id is None:
                self._close_client()
                return

            self._sessions.pop(session_id, None)
            if not self._sessions:
                self._close_client()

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
        self._sessions.clear()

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

    def read_thread(self, thread_id: str) -> Any:
        with self._lock:
            self._ensure_client()
            codex = self._codex
            thread = codex.thread_resume(thread_id)
        return thread.read()

    def read_session_thread(self, session_id: str) -> Any:
        with self._lock:
            self._ensure_client()
            session = self.get_session(session_id)
            thread = self._thread_for_session(session, approval_mode=ApprovalMode.deny_all)
        return thread.read()

    def list_threads(self, *, limit: int | None = None, use_state_db_only: bool | None = None) -> Any:
        with self._lock:
            self._ensure_client()
            codex = self._codex
        return codex.thread_list(limit=limit, use_state_db_only=use_state_db_only)

    def _thread_for_session(self, session: CodexSession, *, approval_mode):
        workspace = Path(session.workspace_path)
        if session.thread_id:
            return self._codex.thread_resume(
                session.thread_id,
                model=CODEX_SDK_MODEL,
                cwd=str(workspace),
                approval_mode=approval_mode,
            )

        thread = self._codex.thread_start(
            model=CODEX_SDK_MODEL,
            cwd=str(workspace),
            approval_mode=approval_mode,
        )
        self._set_session_thread(session.id, thread.id)
        return thread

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

    def _touch_session(self, session_id: str) -> None:
        session = self._sessions.get(session_id)
        if session is None:
            return
        self._sessions[session_id] = CodexSession(
            id=session.id,
            space_id=session.space_id,
            agent_id=session.agent_id,
            thread_id=session.thread_id,
            workspace_path=session.workspace_path,
            title=session.title,
            created_at=session.created_at,
            updated_at=_utc_now(),
        )

    def _set_session_thread(self, session_id: str, thread_id: str) -> None:
        session = self._sessions.get(session_id)
        if session is None:
            return
        self._sessions[session_id] = CodexSession(
            id=session.id,
            space_id=session.space_id,
            agent_id=session.agent_id,
            thread_id=thread_id,
            workspace_path=session.workspace_path,
            title=session.title,
            created_at=session.created_at,
            updated_at=_utc_now(),
        )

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


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


codex_session_manager = CodexSessionManager()
