import re
from pathlib import Path

from core.config import WORKSPACE_ROOT
from database.connection import get_conn

CODEX_SANDBOXES = {"read_only", "workspace_write", "full_access"}
CODEX_APPROVAL_MODES = {"deny_all", "auto_review"}


def slugify_space_name(name: str) -> str:
    """把 Space 名称转换成可用于 URL、目录名和 workspace path 的 slug。"""
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "space"


def workspace_root() -> Path:
    return Path(WORKSPACE_ROOT).expanduser().resolve()


def user_workspace_home(owner_id: str) -> Path:
    return workspace_root() / "owners" / owner_id


def user_codex_home(owner_id: str) -> Path:
    return user_workspace_home(owner_id) / ".codex"


def default_space_cwd(owner_id: str, space_id: str) -> str:
    return str(user_workspace_home(owner_id) / "spaces" / space_id)


def normalize_space_cwd(owner_id: str, space_id: str, value: str | None) -> str:
    raw = (value or "").strip()
    path = Path(raw).expanduser() if raw else Path(default_space_cwd(owner_id, space_id))
    if not path.is_absolute():
        path = workspace_root() / path
    resolved = path.resolve()
    root = workspace_root()
    if resolved != root and root not in resolved.parents:
        raise ValueError(f"Codex cwd must be inside {root}")
    return str(resolved)


def normalize_codex_sandbox(value: str | None) -> str:
    normalized = (value or "workspace_write").strip().replace("-", "_")
    if normalized not in CODEX_SANDBOXES:
        raise ValueError("Unsupported Codex sandbox")
    return normalized


def normalize_codex_approval_mode(value: str | None) -> str:
    normalized = (value or "deny_all").strip()
    if normalized not in CODEX_APPROVAL_MODES:
        raise ValueError("Unsupported Codex approval mode")
    return normalized


def get_space_runtime(owner_id: str, space_id: str) -> dict | None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, codex_cwd, codex_sandbox, codex_approval_mode, codex_memory_enabled
                FROM spaces
                WHERE id = %s
                  AND owner_id = %s
                  AND status = 'active'
                """,
                (space_id, owner_id),
            )
            row = cur.fetchone()
    if not row:
        return None
    cwd = normalize_space_cwd(owner_id, str(row[0]), row[1])
    return {
        "space_id": str(row[0]),
        "codex_cwd": cwd,
        "codex_sandbox": normalize_codex_sandbox(row[2]),
        "codex_approval_mode": normalize_codex_approval_mode(row[3]),
        "codex_memory_enabled": bool(row[4]),
    }
