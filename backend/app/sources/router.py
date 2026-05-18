from fastapi import APIRouter, Depends, File, UploadFile

from app.auth import get_current_user
from app.sources.service import list_source_files, save_uploaded_source

router = APIRouter(prefix="/sources", tags=["sources"])


@router.get("")
def list_sources(current_user: dict = Depends(get_current_user)):
    return {"sources": list_source_files()}


@router.post("/upload")
def upload_source(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    return save_uploaded_source(file, current_user["id"])
