import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, UploadFile

from app.auth import get_current_user
from app.config import WORKSPACE_ROOT

router = APIRouter(prefix="/sources", tags=["sources"])


def workspace_source_dir() -> Path:
    source_dir = (Path(WORKSPACE_ROOT).expanduser().resolve() / "sources")
    source_dir.mkdir(parents=True, exist_ok=True)
    return source_dir


def safe_filename(filename: str) -> str:
    name = Path(filename or "source").name.strip()
    return name or "source"


def unique_upload_path(source_dir: Path, filename: str) -> Path:
    """Avoid overwriting an existing uploaded source with the same filename."""
    original = safe_filename(filename)
    candidate = source_dir / original
    if not candidate.exists():
        return candidate

    stem = candidate.stem or "source"
    suffix = candidate.suffix
    return source_dir / f"{stem}-{uuid.uuid4().hex[:8]}{suffix}"


def serialize_source_file(path: Path, source_dir: Path) -> dict:
    stat = path.stat()
    return {
        "filename": path.name,
        "relative_path": f"sources/{path.relative_to(source_dir)}",
        "size": stat.st_size,
        "modified_at": stat.st_mtime,
    }


@router.get("")
def list_sources(current_user: dict = Depends(get_current_user)):
    source_dir = workspace_source_dir()
    files = [
        serialize_source_file(path, source_dir)
        for path in source_dir.iterdir()
        if path.is_file()
    ]
    files.sort(key=lambda item: item["modified_at"], reverse=True)
    return {"sources": files}


@router.post("/upload")
def upload_source(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    source_dir = workspace_source_dir()
    target_path = unique_upload_path(source_dir, file.filename)

    with target_path.open("wb") as output:
        shutil.copyfileobj(file.file, output)

    return {
        "filename": target_path.name,
        "path": str(target_path),
        "relative_path": f"sources/{target_path.name}",
        "size": target_path.stat().st_size,
        "uploaded_by": current_user["id"],
    }
