from fastapi import APIRouter, Depends

from app.auth import get_current_user
from app.common.file_manager.schemas import CompleteUploadRequest, InitUploadRequest
from app.common.file_manager.service import (
    complete_file_upload as complete_file_upload_service,
    delete_file,
    get_file_download_url,
    init_file_upload as init_file_upload_service,
    list_uploaded_files,
)

router = APIRouter(prefix="/file-manager", tags=["file-manager"])


@router.post("/upload/init")
def init_file_upload(payload: InitUploadRequest, current_user: dict = Depends(get_current_user)):
    return init_file_upload_service(
        filename=payload.filename,
        size=payload.size,
        mime_type=payload.mime_type,
    )


@router.post("/upload/complete")
def complete_file_upload(payload: CompleteUploadRequest, current_user: dict = Depends(get_current_user)):
    return complete_file_upload_service(
        object_key=payload.object_key,
        filename=payload.filename,
        size=payload.size,
        mime_type=payload.mime_type,
        etag=payload.etag,
        uploaded_by=current_user["id"],
    )


@router.get("/files")
def list_files(current_user: dict = Depends(get_current_user)):
    return {"files": list_uploaded_files(uploaded_by=current_user["id"])}


@router.get("/files/{file_id}/download-url")
def download_url(file_id: str, current_user: dict = Depends(get_current_user)):
    return get_file_download_url(file_id, uploaded_by=current_user["id"])


@router.delete("/files/{file_id}")
def delete_file_by_id(file_id: str, current_user: dict = Depends(get_current_user)):
    return delete_file(file_id, uploaded_by=current_user["id"])
