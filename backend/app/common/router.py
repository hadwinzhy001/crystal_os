from fastapi import APIRouter, Depends, Query

from app.auth import get_current_user
from app.common.schemas import CompleteUploadRequest, InitUploadRequest
from app.common.service import (
    complete_oss_upload,
    delete_source,
    get_reader_capabilities,
    get_source_download_url,
    get_source_reading,
    init_oss_upload,
    list_uploaded_sources,
    read_source_document,
)

router = APIRouter(prefix="/common", tags=["common"])


@router.post("/file-manager/upload/init")
def init_file_upload(payload: InitUploadRequest, current_user: dict = Depends(get_current_user)):
    return init_oss_upload(
        filename=payload.filename,
        size=payload.size,
        mime_type=payload.mime_type,
        biz_type=payload.biz_type,
        biz_id=payload.biz_id,
    )


@router.post("/file-manager/upload/complete")
def complete_file_upload(payload: CompleteUploadRequest, current_user: dict = Depends(get_current_user)):
    return complete_oss_upload(
        object_key=payload.object_key,
        filename=payload.filename,
        size=payload.size,
        mime_type=payload.mime_type,
        biz_type=payload.biz_type,
        biz_id=payload.biz_id,
        analysis_requirement=payload.analysis_requirement,
        etag=payload.etag,
        uploaded_by=current_user["id"],
    )


@router.get("/file-manager/files")
def list_files(current_user: dict = Depends(get_current_user)):
    return {"files": list_uploaded_sources()}


@router.get("/file-manager/readers/capabilities")
def readers_capabilities(current_user: dict = Depends(get_current_user)):
    return get_reader_capabilities()


@router.get("/file-manager/files/{file_id}/download-url")
def download_url(file_id: str, current_user: dict = Depends(get_current_user)):
    return get_source_download_url(file_id)


@router.get("/file-manager/files/{file_id}/reading")
def file_reading(file_id: str, refresh: bool = Query(default=False), current_user: dict = Depends(get_current_user)):
    if refresh:
        return read_source_document(file_id, refresh=True)
    return get_source_reading(file_id)


@router.post("/file-manager/files/{file_id}/reading")
def rebuild_file_reading(file_id: str, current_user: dict = Depends(get_current_user)):
    return read_source_document(file_id, refresh=True)


@router.delete("/file-manager/files/{file_id}")
def delete_file_by_id(file_id: str, current_user: dict = Depends(get_current_user)):
    return delete_source(file_id)
