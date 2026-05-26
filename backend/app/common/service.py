import json
import re
import uuid
from datetime import UTC, datetime
from pathlib import Path

from fastapi import HTTPException, status

from app.common.document_reader import (
    download_source_to_temp,
    is_supported_document,
    load_reading,
    reader_capabilities,
    read_document,
    write_reading,
)
from core.settings import settings
from platform_services.storage.oss import create_direct_upload, object_uri, policy_expire_seconds, sign_download_url


def _utc_now() -> datetime:
    """统一生成带 UTC 时区的当前时间。"""
    return datetime.now(UTC)


def _workspace_registry_path() -> Path:
    """返回 source manager 的本地 registry 路径；只保存 OSS key 等元数据。"""
    root = Path(settings.workspace_root).expanduser().resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root / "sources" / "registry.json"


def _ensure_parent(path: Path) -> None:
    """写文件前确保父目录存在。"""
    path.parent.mkdir(parents=True, exist_ok=True)


def _read_registry() -> list[dict]:
    """读取 source registry；文件不存在或损坏时返回空列表，避免页面崩溃。"""
    path = _workspace_registry_path()
    if not path.exists():
        return []
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []


def _write_registry(items: list[dict]) -> None:
    """把 source manager 元数据写回 registry。"""
    path = _workspace_registry_path()
    _ensure_parent(path)
    _atomic_write_json(path, items)


def _atomic_write_json(path: Path, payload: dict | list) -> None:
    temp_path = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
    try:
        temp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        temp_path.replace(path)
    finally:
        temp_path.unlink(missing_ok=True)


def _display_filename(filename: str) -> str:
    """保留用户可读文件名，用于 Source 展示和 reader artifact。"""
    leaf_name = (filename or "").replace("\\", "/").split("/")[-1]
    cleaned = re.sub(r"[\x00-\x1f\x7f]+", "", leaf_name).strip()
    return cleaned[:255] or "file"


def init_oss_upload(*, filename: str, size: int, mime_type: str, biz_type: str, biz_id: str | None) -> dict:
    """初始化前端直传 OSS：生成 object key、policy、签名和表单字段。"""
    return create_direct_upload(filename=filename, size=size, mime_type=mime_type, biz_type=biz_type, biz_id=biz_id)


def complete_oss_upload(*, object_key: str, filename: str, size: int, mime_type: str, biz_type: str, biz_id: str | None, analysis_requirement: str | None, etag: str | None, uploaded_by: str) -> dict:
    """前端直传成功后登记 source 元数据；不会再次上传或搬运文件。"""
    display_name = _display_filename(filename)
    readable = is_supported_document(display_name, mime_type)
    item = {
        "id": uuid.uuid4().hex,
        "filename": display_name,
        "relative_path": object_uri(object_key),
        "size": size,
        "uploaded_at": _utc_now().isoformat(),
        "status": "completed",
        "mime_type": mime_type,
        "object_key": object_key,
        "etag": etag,
        "biz_type": biz_type,
        "biz_id": biz_id,
        "analysis_requirement": (analysis_requirement or "").strip(),
        "uploaded_by": uploaded_by,
        "deleted": False,
        "deleted_at": None,
        "reader": {
            "supported": readable,
            "status": "pending" if readable else "unsupported",
            "artifact_path": None,
            "section_count": 0,
            "text_chars": 0,
            "image_count": 0,
            "error": None,
        },
    }

    items = _read_registry()
    items.insert(0, item)
    _write_registry(items)
    return item


def list_uploaded_sources() -> list[dict]:
    """列出未被 manager 软删除的 source 元数据。"""
    return [item for item in _read_registry() if not item.get("deleted", False)]


def get_reader_capabilities() -> dict:
    return reader_capabilities()


def _find_source(source_id: str) -> tuple[list[dict], int, dict]:
    items = _read_registry()
    index = next((idx for idx, item in enumerate(items) if item.get("id") == source_id and not item.get("deleted", False)), -1)
    if index < 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found")
    return items, index, items[index]


def _set_reader_state(source_id: str, reader_state: dict) -> None:
    items, index, source = _find_source(source_id)
    source["reader"] = {**(source.get("reader") or {}), **reader_state}
    items[index] = source
    _write_registry(items)


def get_source_download_url(source_id: str) -> dict:
    """按 source ID 返回临时下载 URL。"""
    _, _, source = _find_source(source_id)

    object_key = source.get("object_key")
    if not object_key:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Source has no object key")

    return {
        "id": source_id,
        "url": sign_download_url(object_key, source.get("filename")),
        "expire_seconds": policy_expire_seconds(),
    }


def read_source_document(source_id: str, refresh: bool = False) -> dict:
    """读取 PDF/PPT/TXT 等 source，生成统一结构化 artifact。"""
    _, _, source = _find_source(source_id)
    filename = source.get("filename") or ""
    if not is_supported_document(filename, source.get("mime_type")):
        _set_reader_state(source_id, {"supported": False, "status": "unsupported", "error": "Unsupported source document type"})
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Unsupported source document type")

    existing = load_reading(source_id)
    if existing and not refresh:
        _sync_reader_state_from_reading(source_id, existing)
        return existing

    _set_reader_state(source_id, {"supported": True, "status": "processing", "error": None})
    temp_path: Path | None = None
    try:
        local_path = _resolve_local_source(source)
        if local_path is None:
            object_key = source.get("object_key")
            if not object_key:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Source has no readable file location")
            temp_path = download_source_to_temp(source, sign_download_url(object_key, filename))
            local_path = temp_path

        payload = read_document(source, local_path)
        payload["created_at"] = _utc_now().isoformat()
        payload["artifact_path"] = _reader_artifact_relpath(source_id)
        write_reading(source_id, payload)
        _set_reader_state(
            source_id,
            {
                "supported": True,
                "status": "ready",
                "artifact_path": payload["artifact_path"],
                "section_count": payload["section_count"],
                "text_chars": payload["text_chars"],
                "image_count": payload["image_count"],
                "error": None,
            },
        )
        return payload
    except HTTPException as exc:
        _set_reader_state(source_id, {"supported": True, "status": "failed", "error": str(exc.detail)})
        raise
    except Exception as exc:
        _set_reader_state(source_id, {"supported": True, "status": "failed", "error": str(exc)})
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"Source reading failed: {exc}") from exc
    finally:
        if temp_path:
            temp_path.unlink(missing_ok=True)


def get_source_reading(source_id: str) -> dict:
    existing = load_reading(source_id)
    if existing:
        _sync_reader_state_from_reading(source_id, existing)
        return existing
    return read_source_document(source_id, refresh=False)


def _sync_reader_state_from_reading(source_id: str, reading: dict) -> None:
    _set_reader_state(
        source_id,
        {
            "supported": True,
            "status": reading.get("status") or "ready",
            "artifact_path": reading.get("artifact_path") or _reader_artifact_relpath(source_id),
            "section_count": reading.get("section_count", 0),
            "text_chars": reading.get("text_chars", 0),
            "image_count": reading.get("image_count", 0),
            "error": None,
        },
    )


def _resolve_local_source(source: dict) -> Path | None:
    relative_path = source.get("relative_path") or ""
    if not relative_path or relative_path.startswith("oss://"):
        return None
    root = Path(settings.workspace_root).expanduser().resolve()
    candidate = (root / relative_path).resolve()
    if root in candidate.parents and candidate.exists() and candidate.is_file():
        return candidate
    return None


def _reader_artifact_relpath(source_id: str) -> str:
    return f"sources/readings/{re.sub(r'[^A-Za-z0-9._-]+', '_', source_id)[:128] or 'source'}.json"


def delete_source(source_id: str) -> dict:
    """只软删除 manager 记录，不删除真实 OSS object。"""
    items = _read_registry()
    index = next((idx for idx, item in enumerate(items) if item.get("id") == source_id), -1)
    if index < 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found")

    target = items[index]
    if target.get("deleted", False):
        return {"id": source_id, "deleted": True, "soft_deleted": True}

    target["deleted"] = True
    target["deleted_at"] = _utc_now().isoformat()
    items[index] = target
    _write_registry(items)
    return {"id": source_id, "deleted": True, "soft_deleted": True}
