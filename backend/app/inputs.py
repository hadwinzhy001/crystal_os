import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, UploadFile

from app.auth import get_current_user
from app.config import WORKSPACE_ROOT

router = APIRouter(prefix="/inputs", tags=["inputs"])


def workspace_source_dir() -> Path:
    source_dir = (Path(WORKSPACE_ROOT).expanduser().resolve() / "source")
    source_dir.mkdir(parents=True, exist_ok=True)
    return source_dir


def safe_filename(filename: str) -> str:
    name = Path(filename or "input").name.strip()
    return name or "input"


def unique_upload_path(source_dir: Path, filename: str) -> Path:
    original = safe_filename(filename)
    candidate = source_dir / original
    if not candidate.exists():
        return candidate

    stem = candidate.stem or "input"
    suffix = candidate.suffix
    return source_dir / f"{stem}-{uuid.uuid4().hex[:8]}{suffix}"


@router.post("/upload")
def upload_input(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    source_dir = workspace_source_dir()
    target_path = unique_upload_path(source_dir, file.filename)

    with target_path.open("wb") as output:
        shutil.copyfileobj(file.file, output)

    return {
        "filename": target_path.name,
        "path": str(target_path),
        "relative_path": f"source/{target_path.name}",
        "size": target_path.stat().st_size,
        "uploaded_by": current_user["id"],
    }
