from database.connection import get_conn
from platform_services.workspace import (
    default_space_cwd,
    normalize_codex_approval_mode,
    normalize_codex_sandbox,
    normalize_space_cwd,
    slugify_space_name,
)


def serialize_space(row):
    """把数据库行转换成 API 返回的 Space 字典。"""
    space = {
        "id": str(row[0]),
        "name": row[1],
        "slug": row[2],
        "description": row[3],
        "codex_cwd": row[4],
        "codex_sandbox": row[5],
        "codex_approval_mode": row[6],
        "codex_memory_enabled": bool(row[7]),
        "icon": row[8],
        "status": row[9],
        "created_at": row[10].isoformat(),
        "updated_at": row[11].isoformat(),
    }
    if len(row) > 13:
        space["owner_id"] = str(row[12])
        space["owner_name"] = row[13]
    return space


def make_unique_space_slug(cur, owner_id: str, name: str, exclude_space_id: str | None = None) -> str:
    """在单个用户范围内生成不冲突的空间 slug。"""
    base_slug = slugify_space_name(name)
    slug = base_slug
    index = 2
    while True:
        if exclude_space_id:
            cur.execute(
                "SELECT 1 FROM spaces WHERE owner_id = %s AND slug = %s AND id <> %s",
                (owner_id, slug, exclude_space_id),
            )
        else:
            cur.execute(
                "SELECT 1 FROM spaces WHERE owner_id = %s AND slug = %s",
                (owner_id, slug),
            )
        if not cur.fetchone():
            return slug
        slug = f"{base_slug}-{index}"
        index += 1


def list_user_spaces(owner_id: str):
    """列出当前用户拥有的所有 Space。"""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT s.id, s.name, s.slug, s.description, s.codex_cwd, s.codex_sandbox, s.codex_approval_mode, s.codex_memory_enabled,
                       s.icon, s.status, s.created_at, s.updated_at, u.id, u.username
                FROM spaces s
                JOIN users u ON u.id = s.owner_id
                WHERE s.owner_id = %s
                ORDER BY s.created_at ASC
                """,
                (owner_id,),
            )
            return [serialize_space(row) for row in cur.fetchall()]


def create_user_space(
    owner_id: str,
    name: str,
    description: str,
    icon: str,
    codex_cwd: str | None = None,
    codex_sandbox: str = "workspace_write",
    codex_approval_mode: str = "deny_all",
    codex_memory_enabled: bool = True,
):
    """创建 Space，并在用户范围内生成唯一 slug。"""
    with get_conn() as conn:
        with conn.cursor() as cur:
            slug = make_unique_space_slug(cur, owner_id, name)
            sandbox = normalize_codex_sandbox(codex_sandbox)
            approval_mode = normalize_codex_approval_mode(codex_approval_mode)
            cur.execute(
                """
                INSERT INTO spaces (owner_id, name, slug, description, icon, codex_sandbox, codex_approval_mode, codex_memory_enabled)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                (owner_id, name, slug, description, icon, sandbox, approval_mode, codex_memory_enabled),
            )
            space_id = str(cur.fetchone()[0])
            cwd = normalize_space_cwd(owner_id, space_id, codex_cwd or default_space_cwd(owner_id, space_id))
            cur.execute(
                """
                UPDATE spaces
                SET codex_cwd = %s
                WHERE id = %s
                  AND owner_id = %s
                RETURNING id, name, slug, description, codex_cwd, codex_sandbox, codex_approval_mode, codex_memory_enabled,
                          icon, status, created_at, updated_at, owner_id, (SELECT username FROM users WHERE users.id = spaces.owner_id)
                """,
                (cwd, space_id, owner_id),
            )
            row = cur.fetchone()
        conn.commit()
        return serialize_space(row)


def update_user_space(owner_id: str, space_id: str, name: str):
    """重命名 Space，同时同步更新 slug。"""
    with get_conn() as conn:
        with conn.cursor() as cur:
            slug = make_unique_space_slug(cur, owner_id, name, exclude_space_id=space_id)
            cur.execute(
                """
                UPDATE spaces
                SET name = %s,
                    slug = %s,
                    updated_at = NOW()
                WHERE id = %s
                  AND owner_id = %s
                RETURNING id, name, slug, description, codex_cwd, codex_sandbox, codex_approval_mode, codex_memory_enabled,
                          icon, status, created_at, updated_at, owner_id, (SELECT username FROM users WHERE users.id = spaces.owner_id)
                """,
                (name, slug, space_id, owner_id),
            )
            row = cur.fetchone()
        conn.commit()
        return serialize_space(row) if row else None


def delete_user_space(owner_id: str, space_id: str) -> bool:
    """删除用户自己的 Space；返回是否实际删除。"""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM spaces WHERE id = %s AND owner_id = %s",
                (space_id, owner_id),
            )
            deleted = cur.rowcount > 0
        conn.commit()
        return deleted
