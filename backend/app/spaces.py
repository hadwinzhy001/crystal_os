import re

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.auth import get_current_user
from app.db import get_conn

router = APIRouter(prefix="/spaces", tags=["spaces"])


class SpaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)


def slugify_space_name(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "space"


def serialize_space(row):
    return {
        "id": str(row[0]),
        "name": row[1],
        "slug": row[2],
        "description": row[3],
        "status": row[4],
        "created_at": row[5].isoformat(),
        "updated_at": row[6].isoformat(),
    }


def make_unique_space_slug(cur, owner_id: str, name: str) -> str:
    base_slug = slugify_space_name(name)
    slug = base_slug
    index = 2
    while True:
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
                SELECT id, name, slug, description, status, created_at, updated_at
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

    with get_conn() as conn:
        with conn.cursor() as cur:
            slug = make_unique_space_slug(cur, current_user["id"], name)
            cur.execute(
                """
                INSERT INTO spaces (owner_id, name, slug, description)
                VALUES (%s, %s, %s, %s)
                RETURNING id, name, slug, description, status, created_at, updated_at
                """,
                (current_user["id"], name, slug, space.description.strip()),
            )
            row = cur.fetchone()
        conn.commit()
        return serialize_space(row)
