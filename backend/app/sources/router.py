from fastapi import APIRouter, Depends, status

from app.auth import get_current_user
from app.sources.schemas import SourceCreate
from app.sources.service import create_user_source, delete_user_source, get_source_download_url, list_user_sources

router = APIRouter(prefix="/sources", tags=["sources"])


@router.get("")
def list_sources(current_user: dict = Depends(get_current_user)):
    return {"sources": list_user_sources(current_user["id"])}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_source(payload: SourceCreate, current_user: dict = Depends(get_current_user)):
    return create_user_source(
        owner_id=current_user["id"],
        file_id=payload.file_id,
        space_id=payload.space_id,
        analysis_requirement=payload.analysis_requirement,
    )


@router.get("/{source_id}/download-url")
def download_source_url(source_id: str, current_user: dict = Depends(get_current_user)):
    return get_source_download_url(current_user["id"], source_id)


@router.delete("/{source_id}")
def delete_source(source_id: str, current_user: dict = Depends(get_current_user)):
    return delete_user_source(current_user["id"], source_id)
