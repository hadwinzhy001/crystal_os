import os
from dataclasses import dataclass, field


def env_bool(name: str, default: bool = False) -> bool:
    """把常见环境变量写法解析成布尔值。"""
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class AuthSettings:
    """认证和默认管理员相关配置。"""

    secret_key: str = field(default_factory=lambda: os.getenv("JWT_SECRET", "dev-secret-change-me"))
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    default_admin_username: str = field(default_factory=lambda: os.getenv("DEFAULT_ADMIN_USERNAME", "admin"))
    default_admin_password: str = field(default_factory=lambda: os.getenv("DEFAULT_ADMIN_PASSWORD", "1234abcd"))


@dataclass(frozen=True)
class DatabaseSettings:
    """Postgres 连接配置。"""

    db: str = field(default_factory=lambda: os.getenv("POSTGRES_DB", "crystal_os"))
    user: str = field(default_factory=lambda: os.getenv("POSTGRES_USER", "crystal"))
    password: str = field(default_factory=lambda: os.getenv("POSTGRES_PASSWORD", "crystal_dev_password"))
    host: str = field(default_factory=lambda: os.getenv("POSTGRES_HOST", "postgres"))
    port: str = field(default_factory=lambda: os.getenv("POSTGRES_PORT", "5432"))


@dataclass(frozen=True)
class CodexSettings:
    """Codex CLI/SDK 调用所需配置。"""

    sdk_model: str = field(default_factory=lambda: os.getenv("CODEX_SDK_MODEL", "gpt-5.5"))
    bin: str = field(default_factory=lambda: os.getenv("CODEX_BIN", ""))
    sdk_path: str = field(default_factory=lambda: os.getenv("CODEX_SDK_PATH", ""))
    timeout_seconds: int = field(default_factory=lambda: int(os.getenv("CODEX_TIMEOUT_SECONDS", "60")))
    workdir: str = field(default_factory=lambda: os.getenv("CODEX_WORKDIR", ""))


@dataclass(frozen=True)
class AppSettings:
    """后端应用的聚合配置对象。"""

    workspace_root: str = field(default_factory=lambda: os.getenv("WORKSPACE_ROOT", "../workspace"))
    enable_dev_db: bool = field(default_factory=lambda: env_bool("ENABLE_DEV_DB", False))
    auth: AuthSettings = field(default_factory=AuthSettings)
    database: DatabaseSettings = field(default_factory=DatabaseSettings)
    codex: CodexSettings = field(default_factory=CodexSettings)


settings = AppSettings()
