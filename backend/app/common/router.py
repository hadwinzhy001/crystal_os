from fastapi import APIRouter, Depends

from app.auth import get_current_user
from app.common.schemas import CompleteUploadRequest, InitUploadRequest
from app.common.service import complete_oss_upload, delete_source, get_source_download_url, init_oss_upload, list_uploaded_sources

router = APIRouter(prefix="/common", tags=["common"])


@router.post("/upload/init")
def init_upload(payload: InitUploadRequest, current_user: dict = Depends(get_current_user)):
    return init_oss_upload(
        filename=payload.filename,
        size=payload.size,
        mime_type=payload.mime_type,
        biz_type=payload.biz_type,
        biz_id=payload.biz_id,
    )


@router.post("/upload/complete")
def complete_upload(payload: CompleteUploadRequest, current_user: dict = Depends(get_current_user)):
    return complete_oss_upload(
        object_key=payload.object_key,
        filename=payload.filename,
        size=payload.size,
        mime_type=payload.mime_type,
        biz_type=payload.biz_type,
        biz_id=payload.biz_id,
        etag=payload.etag,
        uploaded_by=current_user["id"],
    )


@router.get("/sources")
def list_sources(current_user: dict = Depends(get_current_user)):
    return {"sources": list_uploaded_sources()}


@router.get("/sources/{source_id}/download-url")
def download_url(source_id: str, current_user: dict = Depends(get_current_user)):
    return get_source_download_url(source_id)


@router.delete("/sources/{source_id}")
def delete_source_by_id(source_id: str, current_user: dict = Depends(get_current_user)):
    return delete_source(source_id)
