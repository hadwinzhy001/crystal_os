"""Aliyun OSS platform adapter.

这里只放 OSS 协议和签名相关逻辑。业务层负责决定文件属于哪个业务对象、
如何登记 metadata、如何展示 reader 状态。
"""

import base64
import hashlib
import hmac
import json
import re
import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

from fastapi import HTTPException, status

from core.settings import settings

_OSS_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_oss_filename(filename: str) -> str:
    """清理用于 OSS 签名和响应头的文件名。"""
    trimmed = filename.strip() or "file"
    cleaned = _OSS_FILENAME_RE.sub("_", trimmed)
    return cleaned[:255] or "file"


def object_uri(object_key: str) -> str:
    """生成业务 registry 中保存的 OSS URI。"""
    return f"oss://{settings.oss.bucket}/{object_key}"


def policy_expire_seconds() -> int:
    return settings.oss.policy_expire_seconds


def create_direct_upload(*, filename: str, size: int, mime_type: str, biz_type: str, biz_id: str | None) -> dict:
    """初始化前端直传 OSS：生成 object key、policy、签名和表单字段。"""
    _require_oss_config()

    max_size = settings.oss.max_file_size_bytes
    if size > max_size:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. max={max_size}",
        )

    object_key = build_object_key(filename, biz_type, biz_id)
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

    return {
        "method": "POST",
        "url": bucket_host(),
        "fields": {
            "key": object_key,
            "OSSAccessKeyId": settings.oss.access_key_id,
            "policy": policy_base64,
            "Signature": _policy_signature(policy_base64),
            "success_action_status": "204",
            "Content-Type": mime_type,
        },
        "object_key": object_key,
        "expire_at": expire_at.isoformat(),
        "max_size": max_size,
    }


def build_object_key(filename: str, biz_type: str, biz_id: str | None) -> str:
    """按业务类型、业务 ID、日期和随机 UUID 生成 OSS object key。"""
    sanitized_name = sanitize_oss_filename(filename)
    ext = _suffix(sanitized_name)
    now = _utc_now()
    biz_type_value = re.sub(r"[^A-Za-z0-9_-]+", "_", biz_type)[:64] or "source"
    biz_id_value = re.sub(r"[^A-Za-z0-9_-]+", "_", biz_id or "common")[:64] or "common"
    return (
        f"uploads/{biz_type_value}/{biz_id_value}/"
        f"{now.strftime('%Y/%m/%d')}/{uuid.uuid4().hex}{ext}"
    )


def sign_download_url(object_key: str, download_name: str | None = None) -> str:
    """生成 OSS 临时下载 URL；下载文件名参数必须参与 canonical resource 签名。"""
    _require_oss_config()

    expires = int((_utc_now() + timedelta(seconds=settings.oss.policy_expire_seconds)).timestamp())
    canonical_resource = f"/{settings.oss.bucket}/{object_key}"
    content_disposition = None
    if download_name:
        content_disposition = f'attachment; filename="{sanitize_oss_filename(download_name)}"'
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

    return f"{bucket_host()}/{quote(object_key, safe='/')}?{'&'.join(params)}"


def bucket_host() -> str:
    """拼出 bucket 访问域名，兼容 endpoint 是否带协议头。"""
    endpoint = settings.oss.endpoint.strip()
    if endpoint.startswith("http://") or endpoint.startswith("https://"):
        return f"{endpoint.split('://', 1)[0]}://{settings.oss.bucket}.{endpoint.split('://', 1)[1]}"
    return f"https://{settings.oss.bucket}.{endpoint}"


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


def _suffix(name: str) -> str:
    """提取文件扩展名；无有效扩展名时返回空字符串。"""
    dot = name.rfind(".")
    if dot <= 0 or dot == len(name) - 1:
        return ""
    return name[dot:].lower()


def _utc_now() -> datetime:
    return datetime.now(UTC)
