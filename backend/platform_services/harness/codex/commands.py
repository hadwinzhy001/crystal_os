from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Any

from core.config import CODEX_SDK_MODEL

CODEX_RPC_COMMANDS = ("/status", "/help", "/skills", "/model", "/sessions", "/goal")


def is_command_message(message: str) -> bool:
    return message.strip().startswith("/")


def _to_serializable(value: Any) -> Any:
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(k): _to_serializable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_to_serializable(item) for item in value]
    model_dump = getattr(value, "model_dump", None)
    if callable(model_dump):
        return _to_serializable(model_dump())
    to_dict = getattr(value, "to_dict", None)
    if callable(to_dict):
        return _to_serializable(to_dict())
    as_dict = getattr(value, "__dict__", None)
    if isinstance(as_dict, dict) and as_dict:
        return _to_serializable(as_dict)
    return str(value)


def dispatch_command(session_manager, *, owner_id: str, session_id: str, message: str) -> dict[str, Any]:
    return CodexCommandDispatcher(session_manager, owner_id=owner_id).dispatch(session_id=session_id, message=message)


class CodexCommandDispatcher:
    """处理 Codex 本地 slash commands；不走模型推理。"""

    def __init__(self, session_manager, *, owner_id: str) -> None:
        self.owner_id = owner_id
        self.session_manager = session_manager

    def dispatch(self, *, session_id: str, message: str) -> dict[str, Any]:
        command_hit = self._handle_special_command(session_id, message)
        if command_hit is None:
            return {"command": message.strip(), "result": {"error": "NOT_A_COMMAND"}}
        return command_hit

    def _rpc(self, method: str, params: dict[str, Any] | None = None) -> Any:
        return _to_serializable(self.session_manager.app_server_rpc(self.owner_id, method, params))

    def _rpc_or_error(self, method: str, params: dict[str, Any] | None = None) -> Any:
        try:
            return self._rpc(method, params)
        except Exception as error:
            return {"error": {"type": type(error).__name__, "message": str(error)}}

    def _handle_special_command(self, session_id: str, message: str) -> dict[str, Any] | None:
        """处理以 '/' 开头的特殊指令，返回结构化数据。"""
        command = message.strip()
        if not is_command_message(command):
            return None

        command_handlers = {
            "/status": self._status_payload,
            "/help": self._help_payload,
            "/?": self._help_payload,
            "/skills": self._skills_payload,
            "/model": self._model_payload,
            "/models": self._model_payload,
            "/sessions": self._sessions_payload,
        }
        handler = command_handlers.get(command)
        if handler is not None:
            return {"command": command, "result": handler(session_id)}
        if command == "/goal" or command.startswith("/goal "):
            return {"command": command, "result": self._goal_payload(session_id, command)}

        return {
            "command": command,
            "result": {
                "error": "UNSUPPORTED_COMMAND",
                "supported_commands": list(CODEX_RPC_COMMANDS),
            },
        }

    def _status_payload(self, session_id: str) -> dict[str, Any]:
        session = self.session_manager.get_session(self.owner_id, session_id)
        account = _to_serializable(self.session_manager.account(self.owner_id, refresh_token=False))
        rate_limits = self._rpc("account/rateLimits/read", {})
        models = _to_serializable(self.session_manager.models(self.owner_id, include_hidden=False))
        config = self._rpc("config/read", {})
        thread = self._read_thread_status(session.id)

        config_values = config.get("config", {}) if isinstance(config, dict) else {}
        model = self._status_model(config_values, models)
        reasoning_effort = config_values.get("model_reasoning_effort") or model.get("defaultReasoningEffort")
        reasoning_summary = config_values.get("model_reasoning_summary") or "auto"

        return {
            "model": self._status_model_line(model, reasoning_effort, reasoning_summary),
            "directory": session.workspace_path,
            "permissions": "Workspace (on-request)",
            "agents_md": self._agents_md_status(session.workspace_path) or "<none>",
            "account": self._status_account_line(account),
            "collaboration_mode": "Default",
            "session": session.thread_id,
            "context_window": self._status_context_window_line(config_values, thread),
            "limits": self._status_limit_lines(rate_limits),
        }

    def _read_thread_status(self, session_id: str) -> dict[str, Any] | None:
        try:
            return _to_serializable(self.session_manager.read_session_thread(self.owner_id, session_id))
        except Exception:
            return None

    def _status_model(self, config_values: dict[str, Any], models: Any) -> dict[str, Any]:
        configured_model = config_values.get("model") or CODEX_SDK_MODEL
        model_list = models.get("data", []) if isinstance(models, dict) else []
        for model in model_list:
            if isinstance(model, dict) and model.get("id") == configured_model:
                return model
        for model in model_list:
            if isinstance(model, dict) and model.get("isDefault"):
                return model
        return {"id": configured_model}

    def _status_model_line(self, model: dict[str, Any], reasoning_effort: str | None, reasoning_summary: str | None) -> str:
        model_name = model.get("id") or CODEX_SDK_MODEL
        effort = reasoning_effort or "medium"
        summary = reasoning_summary or "auto"
        return f"{model_name} (reasoning {effort}, summaries {summary})"

    def _status_account(self, account_payload: Any) -> dict[str, Any] | None:
        account = account_payload.get("account") if isinstance(account_payload, dict) else None
        if not isinstance(account, dict):
            return None
        return {
            "email": account.get("email"),
            "plan_type": account.get("planType"),
            "type": account.get("type"),
        }

    def _status_account_line(self, account_payload: Any) -> str | None:
        account = self._status_account(account_payload)
        if account is None:
            return None
        plan = account.get("plan_type")
        plan_label = plan[:1].upper() + plan[1:] if isinstance(plan, str) and plan else None
        return f"{account.get('email')} ({plan_label})" if plan_label else account.get("email")

    def _status_context_window_line(self, config_values: dict[str, Any], thread_payload: Any) -> str | None:
        configured_window = config_values.get("model_context_window")
        thread = thread_payload.get("thread") if isinstance(thread_payload, dict) else None
        usage = thread.get("usage") if isinstance(thread, dict) else None
        used_tokens = usage.get("totalTokens") if isinstance(usage, dict) else None
        if not isinstance(configured_window, int) or not isinstance(used_tokens, int):
            return None
        left_percent = max(0, round((configured_window - used_tokens) * 100 / configured_window))
        return f"{left_percent}% left ({self._format_token_count(used_tokens)} used / {self._format_token_count(configured_window)})"

    def _status_rate_limits(self, rate_limits_payload: Any) -> list[dict[str, Any]]:
        rate_limits = rate_limits_payload.get("rateLimitsByLimitId") if isinstance(rate_limits_payload, dict) else None
        if not isinstance(rate_limits, dict):
            return []

        result: list[dict[str, Any]] = []
        for limit_id, value in rate_limits.items():
            if not isinstance(value, dict):
                continue
            result.append({
                "limit_id": limit_id,
                "name": value.get("limitName"),
                "plan_type": value.get("planType"),
                "rate_limit_reached_type": value.get("rateLimitReachedType"),
                "primary": self._status_rate_limit_window(value.get("primary")),
                "secondary": self._status_rate_limit_window(value.get("secondary")),
                "credits": value.get("credits"),
            })
        return result

    def _status_rate_limit_window(self, window: Any) -> dict[str, Any] | None:
        if not isinstance(window, dict):
            return None
        used_percent = window.get("usedPercent")
        left_percent = None
        if isinstance(used_percent, (int, float)):
            left_percent = max(0, 100 - used_percent)
        return {
            "used_percent": used_percent,
            "left_percent": left_percent,
            "window_duration_mins": window.get("windowDurationMins"),
            "resets_at": window.get("resetsAt"),
        }

    def _status_limit_lines(self, rate_limits_payload: Any) -> list[dict[str, Any]]:
        rate_limits = self._status_rate_limits(rate_limits_payload)
        rate_limits.sort(key=lambda item: (item.get("limit_id") != "codex", item.get("limit_id") or ""))
        lines: list[dict[str, Any]] = []
        for limit in rate_limits:
            lines.append({
                "name": f"{limit.get('name')} limit" if limit.get("name") else None,
                "primary_label": self._rate_limit_label(limit.get("primary")),
                "primary": self._rate_limit_line(limit.get("primary")),
                "secondary_label": self._rate_limit_label(limit.get("secondary")),
                "secondary": self._rate_limit_line(limit.get("secondary")),
            })
        return lines

    def _rate_limit_label(self, window: Any) -> str | None:
        if not isinstance(window, dict):
            return None
        duration = window.get("window_duration_mins")
        if duration == 300:
            return "5h limit"
        if duration == 10080:
            return "Weekly limit"
        if isinstance(duration, int):
            return f"{duration}m limit"
        return "Limit"

    def _rate_limit_line(self, window: Any) -> str | None:
        if not isinstance(window, dict):
            return None
        left = window.get("left_percent")
        reset = self._format_reset_time(window.get("resets_at"))
        if left is None:
            return None
        return f"{left}% left (resets {reset})" if reset else f"{left}% left"

    def _format_reset_time(self, timestamp: Any) -> str | None:
        if not isinstance(timestamp, (int, float)):
            return None
        reset_at = datetime.fromtimestamp(timestamp)
        now = datetime.now()
        if reset_at.date() == now.date():
            return reset_at.strftime("%H:%M")
        return reset_at.strftime("%H:%M on %-d %b")

    def _format_token_count(self, tokens: int) -> str:
        if tokens >= 1000:
            return f"{tokens / 1000:.1f}K"
        return str(tokens)

    def _agents_md_status(self, workspace_path: str) -> str | None:
        agents_path = Path(workspace_path) / "AGENTS.md"
        return str(agents_path) if agents_path.is_file() else None

    def _help_payload(self, session_id: str) -> dict[str, Any]:
        return {
            "commands": [
                {
                    "command": "/status",
                    "sdk": [
                        "account",
                        "models",
                        "Thread.read",
                    ],
                    "raw_rpc": [
                        "account/rateLimits/read",
                        "config/read",
                    ],
                },
                {"command": "/help", "sdk": [], "raw_rpc": []},
                {"command": "/skills", "sdk": [], "raw_rpc": ["skills/list", "plugin/list", "app/list"]},
                {"command": "/model", "sdk": ["models"], "raw_rpc": ["config/read"]},
                {"command": "/sessions", "sdk": ["thread_list"], "raw_rpc": ["thread/loaded/list"]},
                {"command": "/goal", "sdk": [], "raw_rpc": ["thread/goal/get", "thread/goal/set", "thread/goal/clear"]},
            ],
        }

    def _goal_payload(self, session_id: str, command: str) -> dict[str, Any]:
        args = command.removeprefix("/goal").strip()
        if not args:
            return {
                "action": "get",
                **_to_serializable(self.session_manager.read_session_goal(self.owner_id, session_id)),
            }

        lowered = args.lower()
        if lowered in {"clear", "reset", "unset"}:
            return {
                "action": "clear",
                **_to_serializable(self.session_manager.clear_session_goal(self.owner_id, session_id)),
            }

        status_prefix = "status "
        if lowered.startswith(status_prefix):
            status_value = args[len(status_prefix):].strip()
            if status_value not in {"active", "paused", "complete", "budgetLimited"}:
                return {
                    "error": "INVALID_GOAL_STATUS",
                    "allowed_statuses": ["active", "paused", "complete", "budgetLimited"],
                }
            return {
                "action": "set_status",
                **_to_serializable(self.session_manager.set_session_goal(
                    self.owner_id,
                    session_id,
                    status=status_value,
                )),
            }

        return {
            "action": "set",
            **_to_serializable(self.session_manager.set_session_goal(
                self.owner_id,
                session_id,
                objective=args,
            )),
        }

    def _sessions_payload(self, session_id: str) -> dict[str, Any]:
        session = self.session_manager.get_session(self.owner_id, session_id)
        loaded_threads = self._rpc("thread/loaded/list", {})
        listed_threads = _to_serializable(self.session_manager.list_threads(self.owner_id, limit=50, use_state_db_only=True))
        return {
            "cwd": session.workspace_path,
            "loaded_thread_ids": loaded_threads.get("data", []) if isinstance(loaded_threads, dict) else [],
            "recent_sessions": self._session_command_items(listed_threads),
        }

    def _skills_payload(self, session_id: str) -> dict[str, Any]:
        session = self.session_manager.get_session(self.owner_id, session_id)
        cwd = session.workspace_path
        skills = self._rpc(
            "skills/list",
            {
                "cwds": [cwd],
                "forceReload": True,
                "perCwdExtraUserRoots": self._skills_extra_user_roots(session.space_id, cwd),
            },
        )
        plugins = self._rpc_or_error("plugin/list", {})
        apps = self._rpc_or_error("app/list", {})
        return {
            "items": self._skill_command_items(skills, plugins, apps),
        }

    def _model_payload(self, session_id: str) -> dict[str, Any]:
        config = self._rpc("config/read", {})
        models = _to_serializable(self.session_manager.models(self.owner_id, include_hidden=False))
        config_values = config.get("config", {}) if isinstance(config, dict) else {}
        configured_model = config_values.get("model") or CODEX_SDK_MODEL
        return {
            "items": self._model_command_items(models, configured_model),
            "current_model": configured_model,
        }

    def _skill_command_items(self, skills: Any, plugins: Any, apps: Any) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for plugin in self._iter_plugin_items(plugins):
            items.append({
                "name": plugin.get("displayName") or plugin.get("name") or plugin.get("id"),
                "type": "Plugin",
                "description": plugin.get("description") or plugin.get("shortDescription"),
            })

        for skill in self._iter_skill_items(skills):
            interface = skill.get("interface") if isinstance(skill.get("interface"), dict) else {}
            items.append({
                "name": interface.get("displayName") or skill.get("displayName") or skill.get("name"),
                "type": "Skill",
                "description": interface.get("shortDescription") or skill.get("shortDescription") or skill.get("description"),
            })

        for app in self._iter_app_items(apps):
            items.append({
                "name": app.get("displayName") or app.get("name") or app.get("id"),
                "type": "App",
                "description": app.get("description") or app.get("shortDescription"),
            })
        return items

    def _model_command_items(self, models: Any, current_model: str) -> list[dict[str, Any]]:
        model_list = models.get("data", []) if isinstance(models, dict) else []
        items: list[dict[str, Any]] = []
        for index, model in enumerate(model_list, start=1):
            if not isinstance(model, dict):
                continue
            model_id = model.get("id") or model.get("model")
            items.append({
                "index": index,
                "id": model_id,
                "name": model.get("displayName") or model_id,
                "description": model.get("description"),
                "current": model_id == current_model,
            })
        return items

    def _session_command_items(self, payload: Any) -> list[dict[str, Any]]:
        sessions = payload.get("data", []) if isinstance(payload, dict) else []
        items: list[dict[str, Any]] = []
        for session in sessions:
            if not isinstance(session, dict):
                continue
            items.append({
                "id": session.get("id") or session.get("sessionId"),
                "cwd": session.get("cwd"),
                "preview": session.get("preview"),
                "updated_at": session.get("updatedAt"),
                "status": session.get("status"),
            })
        return items

    def _iter_skill_items(self, payload: Any) -> list[dict[str, Any]]:
        data = payload.get("data", []) if isinstance(payload, dict) else []
        items: list[dict[str, Any]] = []
        for cwd_payload in data:
            if not isinstance(cwd_payload, dict):
                continue
            for skill in cwd_payload.get("skills", []):
                if isinstance(skill, dict):
                    items.append(skill)
        return items

    def _iter_plugin_items(self, payload: Any) -> list[dict[str, Any]]:
        if not isinstance(payload, dict) or payload.get("error"):
            return []
        items: list[dict[str, Any]] = []
        for key in ("plugins", "data", "featuredPlugins"):
            values = payload.get(key)
            if isinstance(values, list):
                items.extend(item for item in values if isinstance(item, dict))
        for marketplace in payload.get("marketplaces", []):
            if not isinstance(marketplace, dict):
                continue
            for key in ("plugins", "featuredPlugins"):
                values = marketplace.get(key)
                if isinstance(values, list):
                    items.extend(item for item in values if isinstance(item, dict))
        return items

    def _iter_app_items(self, payload: Any) -> list[dict[str, Any]]:
        if not isinstance(payload, dict) or payload.get("error"):
            return []
        values = payload.get("apps") or payload.get("data") or []
        return [item for item in values if isinstance(item, dict)]

    def _skills_extra_user_roots(
        self,
        space_id: str,
        cwd: str,
    ) -> list[dict[str, Any]]:
        """让 app-server 额外扫描 Crystal OS 的共享/模板 skill 根目录。"""
        root = self.session_manager.workspace_root()
        roots = [
            str(root / "spaces" / "_template" / "skills"),
            str(root / "shared" / "skills"),
        ]

        existing_roots = [path for path in roots if Path(path).is_dir()]
        if not existing_roots:
            return []
        return [{"cwd": cwd, "extraUserRoots": existing_roots}]
