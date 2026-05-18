from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import get_current_user
from app.spaces.schemas import SPACE_ICONS, SpaceCreate, SpaceUpdate
from app.spaces.service import (
    create_user_space,
    delete_user_space,
    list_user_spaces,
    update_user_space,
)

router = APIRouter(prefix="/spaces", tags=["spaces"])


@router.get("")
def list_spaces(current_user: dict = Depends(get_current_user)):
    return {"spaces": list_user_spaces(current_user["id"])}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_space(space: SpaceCreate, current_user: dict = Depends(get_current_user)):
    name = space.name.strip()
    if not name:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Space name is required")
    icon = space.icon.strip()
    if icon not in SPACE_ICONS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Unsupported space icon")

    return create_user_space(current_user["id"], name, space.description.strip(), icon)


@router.patch("/{space_id}")
def update_space(space_id: str, space: SpaceUpdate, current_user: dict = Depends(get_current_user)):
    name = space.name.strip()
    if not name:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Space name is required")

    updated_space = update_user_space(current_user["id"], space_id, name)
    if not updated_space:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found")
    return updated_space


@router.delete("/{space_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_space(space_id: str, current_user: dict = Depends(get_current_user)):
    if not delete_user_space(current_user["id"], space_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found")
