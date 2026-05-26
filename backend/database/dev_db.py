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
                SELECT
                  c.column_name,
                  c.data_type,
                  c.is_nullable,
                  c.column_default,
                  col_description(cls.oid, c.ordinal_position) AS comment
                FROM information_schema.columns c
                JOIN pg_namespace ns
                  ON ns.nspname = c.table_schema
                JOIN pg_class cls
                  ON cls.relname = c.table_name
                 AND cls.relnamespace = ns.oid
                WHERE c.table_schema = 'public'
                  AND c.table_name = %s
                ORDER BY c.ordinal_position
                """,
                (table_name,),
            )
            columns = [
                {
                    "name": row[0],
                    "type": row[1],
                    "nullable": row[2] == "YES",
                    "default": row[3],
                    "comment": row[4] or "",
                }
                for row in cur.fetchall()
            ]

            if not columns:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Table not found")

            cur.execute(
                """
                SELECT obj_description(cls.oid, 'pg_class')
                FROM pg_class cls
                JOIN pg_namespace ns
                  ON ns.oid = cls.relnamespace
                WHERE ns.nspname = 'public'
                  AND cls.relname = %s
                """,
                (table_name,),
            )
            table_comment = cur.fetchone()[0] or ""

            return {"table": table_name, "comment": table_comment, "columns": columns}


@router.get("/tables/{table_name}/indexes")
def table_indexes(table_name: str):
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
                """
                SELECT
                  indexname,
                  indexdef
                FROM pg_indexes
                WHERE schemaname = 'public'
                  AND tablename = %s
                ORDER BY indexname
                """,
                (table_name,),
            )
            return {
                "table": table_name,
                "indexes": [
                    {
                        "name": row[0],
                        "definition": row[1],
                    }
                    for row in cur.fetchall()
                ],
            }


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
