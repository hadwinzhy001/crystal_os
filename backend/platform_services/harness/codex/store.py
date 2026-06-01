import json
from datetime import datetime
from typing import Any
from uuid import UUID

from psycopg.types.json import Jsonb

from database.connection import get_conn


def serialize_session_row(row) -> dict:
    """把 workbench_sessions 行转换为 CodexSession 可用的字典。"""
    return {
        "id": str(row[0]),
        "owner_id": str(row[1]),
        "space_id": row[2],
        "agent_id": row[3],
        "thread_id": row[4],
        "workspace_path": row[5],
        "sandbox": row[6] if len(row) > 6 else "workspace_write",
        "approval_mode": row[7] if len(row) > 7 else "deny_all",
        "memory_enabled": bool(row[8]) if len(row) > 8 else True,
        "title": row[9],
        "status": row[10],
        "expires_at": _isoformat(row[11]),
        "created_at": _isoformat(row[12]),
        "updated_at": _isoformat(row[13]),
        "last_message_role": row[14] if len(row) > 14 else None,
        "last_message_status": row[15] if len(row) > 15 else None,
        "last_message_content": row[16] if len(row) > 16 else None,
        "last_message_at": _isoformat(row[17]) if len(row) > 17 and row[17] else None,
        "first_user_message_content": row[18] if len(row) > 18 else None,
        "last_user_message_at": _isoformat(row[19]) if len(row) > 19 and row[19] else None,
    }


def cleanup_expired_sessions() -> int:
    """删除超过保留期的 Workbench sessions；消息通过外键级联删除。"""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM workbench_sessions WHERE expires_at < NOW()")
            deleted = cur.rowcount
        conn.commit()
        return deleted


def list_sessions(owner_id: str, *, space_id: str | None = None, agent_id: str | None = None) -> list[dict]:
    cleanup_expired_sessions()
    clauses = ["workbench_sessions.owner_id = %s", "workbench_sessions.status = 'active'", "workbench_sessions.expires_at >= NOW()"]
    params: list[Any] = [owner_id]
    if space_id:
        clauses.append("workbench_sessions.space_id = %s")
        params.append(space_id)
    if agent_id:
        clauses.append("workbench_sessions.agent_id = %s")
        params.append(agent_id)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT workbench_sessions.id,
                       workbench_sessions.owner_id,
                       workbench_sessions.space_id,
                       workbench_sessions.agent_id,
                       workbench_sessions.codex_thread_id,
                       workbench_sessions.workspace_path,
                       workbench_sessions.sandbox,
                       workbench_sessions.approval_mode,
                       workbench_sessions.memory_enabled,
                       workbench_sessions.title,
                       workbench_sessions.status,
                       workbench_sessions.expires_at,
                       workbench_sessions.created_at,
                       workbench_sessions.updated_at,
                       latest.role,
                       latest.status,
                       latest.content,
                       latest.created_at,
                       first_user.content,
                       latest_user.created_at
                FROM workbench_sessions
                LEFT JOIN LATERAL (
                    SELECT role, status, content, created_at
                    FROM workbench_messages
                    WHERE session_id = workbench_sessions.id
                    ORDER BY created_at DESC
                    LIMIT 1
                ) latest ON TRUE
                LEFT JOIN LATERAL (
                    SELECT content
                    FROM workbench_messages
                    WHERE session_id = workbench_sessions.id
                      AND role = 'user'
                    ORDER BY created_at ASC
                    LIMIT 1
                ) first_user ON TRUE
                LEFT JOIN LATERAL (
                    SELECT created_at
                    FROM workbench_messages
                    WHERE session_id = workbench_sessions.id
                      AND role = 'user'
                    ORDER BY created_at DESC
                    LIMIT 1
                ) latest_user ON TRUE
                WHERE {' AND '.join(clauses)}
                ORDER BY workbench_sessions.updated_at DESC
                """,
                params,
            )
            return [serialize_session_row(row) for row in cur.fetchall()]


def create_session(
    *,
    owner_id: str,
    space_id: str,
    agent_id: str,
    workspace_path: str,
    sandbox: str,
    approval_mode: str,
    memory_enabled: bool,
    title: str | None,
    thread_id: str | None = None,
) -> dict:
    cleanup_expired_sessions()
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO workbench_sessions (owner_id, space_id, agent_id, codex_thread_id, workspace_path, sandbox, approval_mode, memory_enabled, title)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id, owner_id, space_id, agent_id, codex_thread_id, workspace_path, sandbox, approval_mode, memory_enabled, title, status, expires_at, created_at, updated_at,
                          NULL::text, NULL::text, NULL::text, NULL::timestamptz, NULL::text, NULL::timestamptz
                """,
                (owner_id, space_id, agent_id, thread_id, workspace_path, sandbox, approval_mode, memory_enabled, title),
            )
            row = cur.fetchone()
        conn.commit()
        return serialize_session_row(row)


def get_session(owner_id: str, session_id: str) -> dict | None:
    cleanup_expired_sessions()
    clauses = ["workbench_sessions.owner_id = %s", "workbench_sessions.status = 'active'", "workbench_sessions.expires_at >= NOW()"]
    params: list[Any] = [owner_id]
    if _is_uuid(session_id):
        clauses.append("(workbench_sessions.id = %s OR workbench_sessions.codex_thread_id = %s)")
        params.extend([session_id, session_id])
    else:
        clauses.append("workbench_sessions.codex_thread_id = %s")
        params.append(session_id)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT workbench_sessions.id,
                       workbench_sessions.owner_id,
                       workbench_sessions.space_id,
                       workbench_sessions.agent_id,
                       workbench_sessions.codex_thread_id,
                       workbench_sessions.workspace_path,
                       workbench_sessions.sandbox,
                       workbench_sessions.approval_mode,
                       workbench_sessions.memory_enabled,
                       workbench_sessions.title,
                       workbench_sessions.status,
                       workbench_sessions.expires_at,
                       workbench_sessions.created_at,
                       workbench_sessions.updated_at,
                       latest.role,
                       latest.status,
                       latest.content,
                       latest.created_at,
                       first_user.content,
                       latest_user.created_at
                FROM workbench_sessions
                LEFT JOIN LATERAL (
                    SELECT role, status, content, created_at
                    FROM workbench_messages
                    WHERE session_id = workbench_sessions.id
                    ORDER BY created_at DESC
                    LIMIT 1
                ) latest ON TRUE
                LEFT JOIN LATERAL (
                    SELECT content
                    FROM workbench_messages
                    WHERE session_id = workbench_sessions.id
                      AND role = 'user'
                    ORDER BY created_at ASC
                    LIMIT 1
                ) first_user ON TRUE
                LEFT JOIN LATERAL (
                    SELECT created_at
                    FROM workbench_messages
                    WHERE session_id = workbench_sessions.id
                      AND role = 'user'
                    ORDER BY created_at DESC
                    LIMIT 1
                ) latest_user ON TRUE
                WHERE {' AND '.join(clauses)}
                """,
                params,
            )
            row = cur.fetchone()
            return serialize_session_row(row) if row else None


def touch_session(owner_id: str, session_id: str) -> dict | None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE workbench_sessions
                SET updated_at = NOW(),
                    expires_at = NOW() + INTERVAL '3 months'
                WHERE id = %s
                  AND owner_id = %s
                RETURNING id, owner_id, space_id, agent_id, codex_thread_id, workspace_path, sandbox, approval_mode, memory_enabled, title, status, expires_at, created_at, updated_at,
                          NULL::text, NULL::text, NULL::text, NULL::timestamptz, NULL::text, NULL::timestamptz
                """,
                (session_id, owner_id),
            )
            row = cur.fetchone()
        conn.commit()
        return serialize_session_row(row) if row else None


def set_session_thread(owner_id: str, session_id: str, thread_id: str) -> dict | None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE workbench_sessions
                SET codex_thread_id = %s,
                    updated_at = NOW(),
                    expires_at = NOW() + INTERVAL '3 months'
                WHERE id = %s
                  AND owner_id = %s
                RETURNING id, owner_id, space_id, agent_id, codex_thread_id, workspace_path, sandbox, approval_mode, memory_enabled, title, status, expires_at, created_at, updated_at,
                          NULL::text, NULL::text, NULL::text, NULL::timestamptz, NULL::text, NULL::timestamptz
                """,
                (thread_id, session_id, owner_id),
            )
            row = cur.fetchone()
        conn.commit()
        return serialize_session_row(row) if row else None


def end_session(owner_id: str, session_id: str) -> bool:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE workbench_sessions
                SET status = 'ended',
                    updated_at = NOW()
                WHERE id = %s
                  AND owner_id = %s
                """,
                (session_id, owner_id),
            )
            updated = cur.rowcount > 0
        conn.commit()
        return updated


def create_message(
    *,
    owner_id: str,
    session_id: str,
    role: str,
    content: str,
    status: str = "completed",
    duration_ms: int | None = None,
    raw_payload: Any | None = None,
) -> dict:
    payload = _json_safe(raw_payload or {})
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO workbench_messages (owner_id, session_id, role, content, status, duration_ms, raw_payload)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id, session_id, owner_id, role, content, status, duration_ms, raw_payload, created_at
                """,
                (owner_id, session_id, role, content, status, duration_ms, Jsonb(payload)),
            )
            row = cur.fetchone()
        conn.commit()
        return serialize_message_row(row)


def list_messages(owner_id: str, session_id: str) -> list[dict]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, session_id, owner_id, role, content, status, duration_ms, raw_payload, created_at
                FROM workbench_messages
                WHERE owner_id = %s
                  AND session_id = %s
                ORDER BY created_at ASC
                """,
                (owner_id, session_id),
            )
            return [serialize_message_row(row) for row in cur.fetchall()]


def serialize_message_row(row) -> dict:
    return {
        "id": str(row[0]),
        "session_id": str(row[1]),
        "owner_id": str(row[2]),
        "role": row[3],
        "content": row[4],
        "status": row[5],
        "duration_ms": row[6],
        "raw_payload": row[7] or {},
        "created_at": _isoformat(row[8]),
    }


def _is_uuid(value: str) -> bool:
    try:
        UUID(str(value))
        return True
    except ValueError:
        return False


def _isoformat(value: Any) -> str:
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value)


def _json_safe(value: Any) -> Any:
    try:
        json.dumps(value)
        return value
    except TypeError:
        return json.loads(json.dumps(value, default=str))
