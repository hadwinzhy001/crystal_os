from fastapi import HTTPException, status

from app.common.file_manager.service import get_file_download_url, get_file_metadata
from database.connection import get_conn


SOURCE_COLUMNS = """
    s.id, s.file_id, s.space_id, s.analysis_requirement, s.status, s.deleted, s.deleted_at,
    s.created_at, s.updated_at,
    f.filename, f.size, f.mime_type, f.storage_provider, f.bucket, f.object_key, f.url, f.etag,
    f.status, f.created_at, f.updated_at
"""


def _serialize_source(row) -> dict:
    space_id = str(row[2]) if row[2] else None
    return {
        "id": str(row[0]),
        "file_id": str(row[1]),
        "space_id": space_id,
        "biz_id": space_id,
        "analysis_requirement": row[3],
        "status": row[4],
        "deleted": row[5],
        "deleted_at": row[6].isoformat() if row[6] else None,
        "created_at": row[7].isoformat(),
        "updated_at": row[8].isoformat(),
        "filename": row[9],
        "size": row[10],
        "mime_type": row[11],
        "storage_provider": row[12],
        "bucket": row[13],
        "object_key": row[14],
        "url": row[15],
        "relative_path": row[15],
        "etag": row[16],
        "file_status": row[17],
        "uploaded_at": row[18].isoformat(),
        "file_updated_at": row[19].isoformat(),
    }


def _assert_space_owner(cur, owner_id: str, space_id: str | None) -> None:
    if not space_id:
        return
    cur.execute(
        """
        SELECT 1
        FROM spaces
        WHERE id = %s
          AND owner_id = %s
        """,
        (space_id, owner_id),
    )
    if not cur.fetchone():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found")


def create_user_source(owner_id: str, file_id: str, space_id: str | None, analysis_requirement: str | None) -> dict:
    """登记业务 Source；原始文件元数据保留在 common file manager。"""
    get_file_metadata(file_id, uploaded_by=owner_id)
    with get_conn() as conn:
        with conn.cursor() as cur:
            _assert_space_owner(cur, owner_id, space_id)
            cur.execute(
                f"""
                INSERT INTO sources (owner_id, file_id, space_id, analysis_requirement)
                VALUES (%s, %s, %s, %s)
                RETURNING id
                """,
                (owner_id, file_id, space_id or None, (analysis_requirement or "").strip()),
            )
            source_id = cur.fetchone()[0]
        conn.commit()
    return get_user_source(owner_id, str(source_id))


def list_user_sources(owner_id: str) -> list[dict]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT {SOURCE_COLUMNS}
                FROM sources s
                JOIN files f ON f.id = s.file_id
                WHERE s.owner_id = %s
                  AND s.deleted = FALSE
                  AND f.deleted = FALSE
                ORDER BY s.created_at DESC
                """,
                (owner_id,),
            )
            return [_serialize_source(row) for row in cur.fetchall()]


def get_user_source(owner_id: str, source_id: str) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT {SOURCE_COLUMNS}
                FROM sources s
                JOIN files f ON f.id = s.file_id
                WHERE s.owner_id = %s
                  AND s.id = %s
                  AND s.deleted = FALSE
                  AND f.deleted = FALSE
                """,
                (owner_id, source_id),
            )
            row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found")
    return _serialize_source(row)


def get_source_download_url(owner_id: str, source_id: str) -> dict:
    source = get_user_source(owner_id, source_id)
    download = get_file_download_url(source["file_id"], uploaded_by=owner_id)
    return {"id": source_id, "file_id": source["file_id"], "url": download["url"], "expire_seconds": download["expire_seconds"]}


def delete_user_source(owner_id: str, source_id: str) -> dict:
    """软删除 Source；当关联文件不再被任何 Source 引用时，一并软删除底层文件资产。"""
    file_deleted = False
    with get_conn() as conn:
        with conn.cursor() as cur:
            # 先删除业务层 Source，并返回 file_id 作为后续引用检查的依据。
            cur.execute(
                """
                UPDATE sources
                SET deleted = TRUE,
                    deleted_at = NOW(),
                    updated_at = NOW()
                WHERE id = %s
                  AND owner_id = %s
                  AND deleted = FALSE
                RETURNING id, file_id
                """,
                (source_id, owner_id),
            )
            row = cur.fetchone()
            if row:
                file_id = row[1]
                # 同一个文件未来可能被多个业务对象复用；仍有活跃 Source 引用时不能删除 file。
                cur.execute(
                    """
                    SELECT 1
                    FROM sources
                    WHERE file_id = %s
                      AND deleted = FALSE
                    LIMIT 1
                    """,
                    (file_id,),
                )
                if not cur.fetchone():
                    # 没有任何活跃引用后，只软删除文件记录；真实 OSS object 仍由底层存储策略处理。
                    cur.execute(
                        """
                        UPDATE files
                        SET deleted = TRUE,
                            deleted_at = NOW(),
                            updated_at = NOW()
                        WHERE id = %s
                          AND deleted = FALSE
                        RETURNING id
                        """,
                        (file_id,),
                    )
                    file_deleted = cur.fetchone() is not None
        conn.commit()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found")
    return {"id": source_id, "deleted": True, "soft_deleted": True, "file_id": str(row[1]), "file_deleted": file_deleted}
