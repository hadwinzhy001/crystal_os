import re

from fastapi import HTTPException, status

from database.connection import get_conn
from platform_services.storage.oss import bucket_name, create_direct_upload, object_uri, policy_expire_seconds, sign_download_url


FILE_COLUMNS = """
    id, filename, size, mime_type, storage_provider, bucket, object_key, url, etag,
    uploaded_by, status, deleted, deleted_at, created_at, updated_at
"""


def _display_filename(filename: str) -> str:
    """保留用户可读文件名，用于文件列表展示。"""
    leaf_name = (filename or "").replace("\\", "/").split("/")[-1]
    cleaned = re.sub(r"[\x00-\x1f\x7f]+", "", leaf_name).strip()
    return cleaned[:255] or "file"


def _serialize_file(row) -> dict:
    return {
        "id": str(row[0]),
        "filename": row[1],
        "relative_path": row[7],
        "size": row[2],
        "uploaded_at": row[13].isoformat(),
        "status": row[10],
        "mime_type": row[3],
        "storage_provider": row[4],
        "bucket": row[5],
        "object_key": row[6],
        "url": row[7],
        "etag": row[8],
        "uploaded_by": str(row[9]) if row[9] else None,
        "deleted": row[11],
        "deleted_at": row[12].isoformat() if row[12] else None,
        "created_at": row[13].isoformat(),
        "updated_at": row[14].isoformat(),
    }


def init_file_upload(*, filename: str, size: int, mime_type: str) -> dict:
    """初始化文件直传：底层由 storage platform 生成上传参数。"""
    return create_direct_upload(filename=filename, size=size, mime_type=mime_type)


def complete_file_upload(*, object_key: str, filename: str, size: int, mime_type: str, etag: str | None, uploaded_by: str) -> dict:
    """前端直传成功后登记文件元数据；不会再次上传或搬运文件。"""
    display_name = _display_filename(filename)
    file_url = object_uri(object_key)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                INSERT INTO files (
                    filename, size, mime_type, storage_provider, bucket, object_key, url, etag,
                    uploaded_by, status
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'completed')
                RETURNING {FILE_COLUMNS}
                """,
                (
                    display_name,
                    size,
                    mime_type,
                    "oss",
                    bucket_name(),
                    object_key,
                    file_url,
                    etag,
                    uploaded_by,
                ),
            )
            row = cur.fetchone()
        conn.commit()
    return _serialize_file(row)


def list_uploaded_files(uploaded_by: str | None = None) -> list[dict]:
    """列出未被 manager 软删除的文件元数据。"""
    where = ["deleted = FALSE"]
    params: list[str] = []
    if uploaded_by:
        where.append("uploaded_by = %s")
        params.append(uploaded_by)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT {FILE_COLUMNS}
                FROM files
                WHERE {' AND '.join(where)}
                ORDER BY created_at DESC
                """,
                params,
            )
            return [_serialize_file(row) for row in cur.fetchall()]


def _find_file(file_id: str, uploaded_by: str | None = None) -> dict:
    where = ["id = %s", "deleted = FALSE"]
    params: list[str] = [file_id]
    if uploaded_by:
        where.append("uploaded_by = %s")
        params.append(uploaded_by)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT {FILE_COLUMNS}
                FROM files
                WHERE {' AND '.join(where)}
                """,
                params,
            )
            row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    return _serialize_file(row)


def get_file_metadata(file_id: str, uploaded_by: str | None = None) -> dict:
    """按文件 ID 获取文件元数据，并可限制上传人。"""
    return _find_file(file_id, uploaded_by=uploaded_by)


def get_file_download_url(file_id: str, uploaded_by: str | None = None) -> dict:
    """按文件 ID 返回临时下载 URL。"""
    file_record = _find_file(file_id, uploaded_by=uploaded_by)

    object_key = file_record.get("object_key")
    if not object_key:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File has no object key")

    return {
        "id": file_id,
        "url": sign_download_url(object_key, file_record.get("filename")),
        "expire_seconds": policy_expire_seconds(),
    }


def delete_file(file_id: str, uploaded_by: str | None = None) -> dict:
    """只软删除 manager 记录，不删除真实 OSS object。"""
    where = ["id = %s", "deleted = FALSE"]
    params: list[str] = [file_id]
    if uploaded_by:
        where.append("uploaded_by = %s")
        params.append(uploaded_by)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                UPDATE files
                SET deleted = TRUE,
                    deleted_at = NOW(),
                    updated_at = NOW()
                WHERE {' AND '.join(where)}
                RETURNING id
                """,
                params,
            )
            row = cur.fetchone()
        conn.commit()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    return {"id": file_id, "deleted": True, "soft_deleted": True}
