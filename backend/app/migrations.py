from app.db import get_conn

MIGRATIONS = [
    (
        "001_create_users",
        [
            'CREATE EXTENSION IF NOT EXISTS "uuid-ossp"',
            """
            CREATE TABLE IF NOT EXISTS users (
              id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
              username VARCHAR(64) UNIQUE NOT NULL,
              password_hash TEXT NOT NULL,
              is_active BOOLEAN NOT NULL DEFAULT TRUE,
              created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """,
        ],
    ),
    (
        "002_create_spaces",
        [
            """
            CREATE TABLE IF NOT EXISTS spaces (
              id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
              owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              name VARCHAR(120) NOT NULL,
              slug VARCHAR(140) NOT NULL,
              description TEXT NOT NULL DEFAULT '',
              status VARCHAR(32) NOT NULL DEFAULT 'active',
              created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
              updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
              UNIQUE (owner_id, slug)
            )
            """,
        ],
    ),
    (
        "003_add_space_icon",
        [
            "ALTER TABLE spaces ADD COLUMN IF NOT EXISTS icon VARCHAR(64) NOT NULL DEFAULT 'folder'",
        ],
    ),
]


def run_migrations():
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

            for version, statements in MIGRATIONS:
                if version in applied_versions:
                    continue

                for statement in statements:
                    cur.execute(statement)

                cur.execute(
                    "INSERT INTO schema_migrations (version) VALUES (%s)",
                    (version,),
                )

        conn.commit()
