import re

from database.connection import get_conn


def slugify_space_name(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "space"


def serialize_space(row):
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
    """Keep space URLs stable per user while avoiding duplicate slugs."""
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
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM spaces WHERE id = %s AND owner_id = %s",
                (space_id, owner_id),
            )
            deleted = cur.rowcount > 0
        conn.commit()
        return deleted
