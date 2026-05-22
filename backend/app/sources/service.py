import shutil
import uuid
from pathlib import Path

from fastapi import UploadFile

from core.config import WORKSPACE_ROOT


def workspace_source_dir() -> Path:
    """返回旧版本地 source 上传目录，并确保目录存在。"""
    source_dir = Path(WORKSPACE_ROOT).expanduser().resolve() / "sources"
    source_dir.mkdir(parents=True, exist_ok=True)
    return source_dir


def safe_filename(filename: str) -> str:
    """只保留文件名部分，避免客户端传入路径穿越。"""
    name = Path(filename or "source").name.strip()
    return name or "source"


def unique_upload_path(source_dir: Path, filename: str) -> Path:
    """上传同名文件时生成唯一文件名，避免覆盖已有输入。"""
    original = safe_filename(filename)
    candidate = source_dir / original
    if not candidate.exists():
        return candidate

    stem = candidate.stem or "source"
    suffix = candidate.suffix
    return source_dir / f"{stem}-{uuid.uuid4().hex[:8]}{suffix}"


def serialize_source_file(path: Path, source_dir: Path) -> dict:
    """把本地文件元数据转换成前端列表需要的字典。"""
    stat = path.stat()
    return {
        "filename": path.name,
        "relative_path": f"sources/{path.relative_to(source_dir)}",
        "size": stat.st_size,
        "modified_at": stat.st_mtime,
    }


def list_source_files() -> list[dict]:
    """列出旧版本地 source 文件，按修改时间倒序返回。"""
    source_dir = workspace_source_dir()
    files = [
        serialize_source_file(path, source_dir)
        for path in source_dir.iterdir()
        if path.is_file()
    ]
    return sorted(files, key=lambda item: item["modified_at"], reverse=True)


def save_uploaded_source(file: UploadFile, uploaded_by: str) -> dict:
    """保存旧版后端直传文件；当前 OSS 直传流程不依赖这个方法。"""
    source_dir = workspace_source_dir()
    target_path = unique_upload_path(source_dir, file.filename)

    with target_path.open("wb") as output:
        shutil.copyfileobj(file.file, output)

    return {
        "filename": target_path.name,
        "path": str(target_path),
        "relative_path": f"sources/{target_path.name}",
        "size": target_path.stat().st_size,
        "uploaded_by": uploaded_by,
    }
