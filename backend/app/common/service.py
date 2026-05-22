import base64
import hashlib
import hmac
import json
import re
import uuid
from urllib.parse import quote
from datetime import UTC, datetime, timedelta
from pathlib import Path

from fastapi import HTTPException, status

from core.settings import settings

_FILENAME_SAFE_RE = re.compile(r"[^A-Za-z0-9._-]+")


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
    path.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")


def _safe_filename(filename: str) -> str:
    """清理用户文件名，避免特殊字符进入响应头或展示字段。"""
    trimmed = filename.strip() or "file"
    cleaned = _FILENAME_SAFE_RE.sub("_", trimmed)
    return cleaned[:255] or "file"


def _suffix(name: str) -> str:
    """提取文件扩展名；无有效扩展名时返回空字符串。"""
    dot = name.rfind(".")
    if dot <= 0 or dot == len(name) - 1:
        return ""
    return name[dot:].lower()


def _build_object_key(filename: str, biz_type: str, biz_id: str | None) -> str:
    """按业务类型、业务 ID、日期和随机 UUID 生成 OSS object key。"""
    safe_name = _safe_filename(filename)
    ext = _suffix(safe_name)
    now = _utc_now()
    biz_type_value = re.sub(r"[^A-Za-z0-9_-]+", "_", biz_type)[:64] or "source"
    biz_id_value = re.sub(r"[^A-Za-z0-9_-]+", "_", biz_id or "common")[:64] or "common"
    return (
        f"uploads/{biz_type_value}/{biz_id_value}/"
        f"{now.strftime('%Y/%m/%d')}/{uuid.uuid4().hex}{ext}"
    )


def _require_oss_config() -> None:
    """校验 OSS 必要配置，缺失时返回服务端配置错误。"""
    if not settings.oss.bucket:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="OSS_BUCKET is not configured")
    if not settings.oss.endpoint:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="OSS_ENDPOINT is not configured")
    if not settings.oss.access_key_id or not settings.oss.access_key_secret:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="OSS access key is not configured")


def _policy_signature(policy_base64: str) -> str:
    """使用 OSS AccessKeySecret 对表单直传 policy 签名。"""
    digest = hmac.new(
        settings.oss.access_key_secret.encode("utf-8"),
        policy_base64.encode("utf-8"),
        hashlib.sha1,
    ).digest()
    return base64.b64encode(digest).decode("utf-8")


def _bucket_host() -> str:
    """拼出 bucket 访问域名，兼容 endpoint 是否带协议头。"""
    endpoint = settings.oss.endpoint.strip()
    if endpoint.startswith("http://") or endpoint.startswith("https://"):
        return f"{endpoint.split('://', 1)[0]}://{settings.oss.bucket}.{endpoint.split('://', 1)[1]}"
    return f"https://{settings.oss.bucket}.{endpoint}"


def init_oss_upload(*, filename: str, size: int, mime_type: str, biz_type: str, biz_id: str | None) -> dict:
    """初始化前端直传 OSS：生成 object key、policy、签名和表单字段。"""
    _require_oss_config()

    max_size = settings.oss.max_file_size_bytes
    if size > max_size:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. max={max_size}",
        )

    object_key = _build_object_key(filename, biz_type, biz_id)
    expire_at = _utc_now() + timedelta(seconds=settings.oss.policy_expire_seconds)

    policy_doc = {
        "expiration": expire_at.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
        "conditions": [
            {"bucket": settings.oss.bucket},
            ["eq", "$key", object_key],
            ["content-length-range", 1, max_size],
        ],
    }
    policy_base64 = base64.b64encode(json.dumps(policy_doc).encode("utf-8")).decode("utf-8")

    fields = {
        "key": object_key,
        "OSSAccessKeyId": settings.oss.access_key_id,
        "policy": policy_base64,
        "Signature": _policy_signature(policy_base64),
        "success_action_status": "204",
        "Content-Type": mime_type,
    }

    return {
        "method": "POST",
        "url": _bucket_host(),
        "fields": fields,
        "object_key": object_key,
        "expire_at": expire_at.isoformat(),
        "max_size": max_size,
    }


def complete_oss_upload(*, object_key: str, filename: str, size: int, mime_type: str, biz_type: str, biz_id: str | None, etag: str | None, uploaded_by: str) -> dict:
    """前端直传成功后登记 source 元数据；不会再次上传或搬运文件。"""
    item = {
        "id": uuid.uuid4().hex,
        "filename": _safe_filename(filename),
        "relative_path": f"oss://{settings.oss.bucket}/{object_key}",
        "size": size,
        "uploaded_at": _utc_now().isoformat(),
        "status": "completed",
        "mime_type": mime_type,
        "object_key": object_key,
        "etag": etag,
        "biz_type": biz_type,
        "biz_id": biz_id,
        "uploaded_by": uploaded_by,
        "deleted": False,
        "deleted_at": None,
    }

    items = _read_registry()
    items.insert(0, item)
    _write_registry(items)
    return item


def list_uploaded_sources() -> list[dict]:
    """列出未被 manager 软删除的 source 元数据。"""
    return [item for item in _read_registry() if not item.get("deleted", False)]


def _sign_download_url(object_key: str, download_name: str | None = None) -> str:
    """生成 OSS 临时下载 URL；下载文件名参数必须参与 canonical resource 签名。"""
    _require_oss_config()

    expires = int((_utc_now() + timedelta(seconds=settings.oss.policy_expire_seconds)).timestamp())
    canonical_resource = f"/{settings.oss.bucket}/{object_key}"
    content_disposition = None
    if download_name:
        content_disposition = f'attachment; filename="{_safe_filename(download_name)}"'
        canonical_resource = f"{canonical_resource}?response-content-disposition={content_disposition}"

    string_to_sign = f"GET\n\n\n{expires}\n{canonical_resource}"
    signature = base64.b64encode(
        hmac.new(
            settings.oss.access_key_secret.encode("utf-8"),
            string_to_sign.encode("utf-8"),
            hashlib.sha1,
        ).digest()
    ).decode("utf-8")

    params = [
        f"OSSAccessKeyId={quote(settings.oss.access_key_id, safe='')}",
        f"Expires={expires}",
        f"Signature={quote(signature, safe='')}",
    ]
    if content_disposition:
        params.append(f"response-content-disposition={quote(content_disposition, safe='')}")

    return f"{_bucket_host()}/{quote(object_key, safe='/')}?{'&'.join(params)}"


def get_source_download_url(source_id: str) -> dict:
    """按 source ID 返回临时下载 URL。"""
    items = _read_registry()
    source = next((item for item in items if item.get("id") == source_id and not item.get("deleted", False)), None)
    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found")

    object_key = source.get("object_key")
    if not object_key:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Source has no object key")

    return {
        "id": source_id,
        "url": _sign_download_url(object_key, source.get("filename")),
        "expire_seconds": settings.oss.policy_expire_seconds,
    }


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
