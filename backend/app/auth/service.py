from datetime import datetime, timedelta, timezone

from jose import jwt
from passlib.context import CryptContext

from core.config import (
    ALGORITHM,
    DEFAULT_ADMIN_PASSWORD,
    DEFAULT_ADMIN_USERNAME,
    SECRET_KEY,
)
from database.connection import get_conn

# 统一密码哈希策略，当前用于默认管理员创建和登录校验。
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def get_user_by_username(username: str):
    """按用户名读取用户认证信息；不存在时返回 None。"""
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


def create_user(username: str, password: str):
    """创建普通激活用户；用户名由路由层做格式校验后传入。"""
    normalized_username = username.strip().lower()
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM users WHERE username = %s", (normalized_username,))
            if cur.fetchone():
                return None
            cur.execute(
                """
                INSERT INTO users (username, password_hash, is_active)
                VALUES (%s, %s, TRUE)
                RETURNING id, username, password_hash, is_active
                """,
                (normalized_username, pwd_context.hash(password)),
            )
            row = cur.fetchone()
        conn.commit()
    return {
        "id": str(row[0]),
        "username": row[1],
        "password_hash": row[2],
        "is_active": row[3],
    }


def ensure_default_admin():
    """迁移创建用户表后，补齐本地开发默认管理员。"""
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
    """校验用户名、激活状态和密码，成功时返回用户记录。"""
    user = get_user_by_username(username)
    if not user or not user["is_active"]:
        return None
    if not pwd_context.verify(password, user["password_hash"]):
        return None
    return user


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    """签发前端 API 请求使用的轻量 JWT。"""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=15))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
