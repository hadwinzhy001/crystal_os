import re

from database.connection import get_conn


def slugify_space_name(name: str) -> str:
    """把 Space 名称转换成可用于 URL、目录名和 workspace path 的 slug。"""
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "space"


def serialize_space(row):
    """把数据库行转换成 API 返回的 Space 字典。"""
    return {
        "id": str(row[0]),
        "name": row[1],
        "slug": row[2],
        "description": row[3],
        "icon": row[4],
        "status": row[5],
        "created_at": row[6].isoformat(),
        "updated_at": row[7].isoformat(),
    }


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
                SELECT id, name, slug, description, icon, status, created_at, updated_at
                FROM spaces
                WHERE owner_id = %s
                ORDER BY created_at ASC
                """,
                (owner_id,),
            )
            return [serialize_space(row) for row in cur.fetchall()]


def create_user_space(owner_id: str, name: str, description: str, icon: str):
    """创建 Space，并在用户范围内生成唯一 slug。"""
    with get_conn() as conn:
        with conn.cursor() as cur:
            slug = make_unique_space_slug(cur, owner_id, name)
            cur.execute(
                """
                INSERT INTO spaces (owner_id, name, slug, description, icon)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING id, name, slug, description, icon, status, created_at, updated_at
                """,
                (owner_id, name, slug, description, icon),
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
                RETURNING id, name, slug, description, icon, status, created_at, updated_at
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
