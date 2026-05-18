from datetime import datetime, timedelta, timezone

from jose import jwt
from passlib.context import CryptContext

from app.config import (
    ALGORITHM,
    DEFAULT_ADMIN_PASSWORD,
    DEFAULT_ADMIN_USERNAME,
    SECRET_KEY,
)
from database.connection import get_conn

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def get_user_by_username(username: str):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, username, password_hash, is_active FROM users WHERE username = %s",
                (username,),
            )
            row = cur.fetchone()
            if not row:
                return None
            return {
                "id": str(row[0]),
                "username": row[1],
                "password_hash": row[2],
                "is_active": row[3],
            }


def ensure_default_admin():
    """Seed the development admin account once migrations have created users."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM users WHERE username = %s", (DEFAULT_ADMIN_USERNAME,))
            if not cur.fetchone():
                cur.execute(
                    "INSERT INTO users (username, password_hash, is_active) VALUES (%s, %s, TRUE)",
                    (DEFAULT_ADMIN_USERNAME, pwd_context.hash(DEFAULT_ADMIN_PASSWORD)),
                )
        conn.commit()


def authenticate_user(username: str, password: str):
    user = get_user_by_username(username)
    if not user or not user["is_active"]:
        return None
    if not pwd_context.verify(password, user["password_hash"]):
        return None
    return user


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    """Issue the small JWT payload consumed by frontend API requests."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=15))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
