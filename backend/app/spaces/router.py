import re

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.auth import get_current_user
from database.connection import get_conn

router = APIRouter(prefix="/spaces", tags=["spaces"])

SPACE_ICONS = {
    "folder",
    "rocket",
    "database",
    "kanban",
    "code",
    "palette",
    "briefcase",
    "users",
    "compass",
    "portal",
}


class SpaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)
    icon: str = Field(default="folder", max_length=64)


class SpaceUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)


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


@router.get("")
def list_spaces(current_user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, name, slug, description, icon, status, created_at, updated_at
                FROM spaces
                WHERE owner_id = %s
                ORDER BY created_at ASC
                """,
                (current_user["id"],),
            )
            return {"spaces": [serialize_space(row) for row in cur.fetchall()]}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_space(space: SpaceCreate, current_user: dict = Depends(get_current_user)):
    name = space.name.strip()
    if not name:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Space name is required")
    icon = space.icon.strip()
    if icon not in SPACE_ICONS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Unsupported space icon")

    with get_conn() as conn:
        with conn.cursor() as cur:
            slug = make_unique_space_slug(cur, current_user["id"], name)
            cur.execute(
                """
                INSERT INTO spaces (owner_id, name, slug, description, icon)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING id, name, slug, description, icon, status, created_at, updated_at
                """,
                (current_user["id"], name, slug, space.description.strip(), icon),
            )
            row = cur.fetchone()
        conn.commit()
        return serialize_space(row)


@router.patch("/{space_id}")
def update_space(space_id: str, space: SpaceUpdate, current_user: dict = Depends(get_current_user)):
    name = space.name.strip()
    if not name:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Space name is required")

    with get_conn() as conn:
        with conn.cursor() as cur:
            slug = make_unique_space_slug(cur, current_user["id"], name, exclude_space_id=space_id)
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
                (name, slug, space_id, current_user["id"]),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found")
        conn.commit()
        return serialize_space(row)


@router.delete("/{space_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_space(space_id: str, current_user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM spaces WHERE id = %s AND owner_id = %s",
                (space_id, current_user["id"]),
            )
            if cur.rowcount == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found")
        conn.commit()
