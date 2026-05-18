from pathlib import Path

from database.connection import get_conn

SQL_DIR = Path(__file__).resolve().parent / "sql"


def _migration_files() -> list[Path]:
    return sorted(SQL_DIR.glob("*.sql"))


def _migration_version(path: Path) -> str:
    return path.stem


def run_migrations():
    """Apply each SQL file once, tracked by filename in schema_migrations."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                  version VARCHAR(120) PRIMARY KEY,
                  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute("SELECT version FROM schema_migrations")
            applied_versions = {row[0] for row in cur.fetchall()}

            for path in _migration_files():
                version = _migration_version(path)
                if version in applied_versions:
                    continue

                cur.execute(path.read_text(encoding="utf-8"))
                cur.execute(
                    "INSERT INTO schema_migrations (version) VALUES (%s)",
                    (version,),
                )

        conn.commit()
