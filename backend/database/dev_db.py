from fastapi import APIRouter, HTTPException, Query, status
from psycopg import sql
from pydantic import BaseModel, Field

from database.connection import get_conn

router = APIRouter(prefix="/dev/db", tags=["dev-db"])

READ_ONLY_PREFIXES = ("select", "with", "explain")


class SqlQuery(BaseModel):
    sql: str = Field(min_length=1, max_length=10000)
    limit: int = Field(default=100, ge=1, le=500)


def rows_to_dicts(cursor, rows):
    """把 psycopg 查询结果转换成前端容易渲染的列和行。"""
    columns = [column.name for column in cursor.description or []]
    return {"columns": columns, "rows": [dict(zip(columns, row, strict=False)) for row in rows]}


def assert_read_only(query: str):
    """限制开发查询接口只执行只读 SQL。"""
    normalized = query.strip().lower()
    if not normalized.startswith(READ_ONLY_PREFIXES):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only read-only SELECT, WITH, and EXPLAIN queries are allowed.",
        )


@router.get("/tables")
def list_tables():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_type = 'BASE TABLE'
                ORDER BY table_name
                """
            )
            return {"tables": [row[0] for row in cur.fetchall()]}


@router.get("/tables/{table_name}/schema")
def table_schema(table_name: str):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT column_name, data_type, is_nullable, column_default
                FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = %s
                ORDER BY ordinal_position
                """,
                (table_name,),
            )
            columns = [
                {
                    "name": row[0],
                    "type": row[1],
                    "nullable": row[2] == "YES",
                    "default": row[3],
                }
                for row in cur.fetchall()
            ]

            if not columns:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Table not found")

            return {"table": table_name, "columns": columns}


@router.get("/tables/{table_name}/rows")
def table_rows(table_name: str, limit: int = Query(default=50, ge=1, le=500)):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT 1
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_name = %s
                """,
                (table_name,),
            )
            if not cur.fetchone():
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Table not found")

            cur.execute(
                sql.SQL("SELECT * FROM {} LIMIT %s").format(sql.Identifier(table_name)),
                (limit,),
            )
            return rows_to_dicts(cur, cur.fetchall())


@router.post("/query")
def run_query(query: SqlQuery):
    assert_read_only(query.sql)

    with get_conn() as conn:
        with conn.cursor() as cur:
            try:
                cur.execute(query.sql)
                rows = cur.fetchmany(query.limit)
                return rows_to_dicts(cur, rows)
            except Exception as error:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=str(error),
                ) from error
