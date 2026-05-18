from app.settings import settings

# 保留常量导出，兼容已经按旧方式读取配置的模块。
SECRET_KEY = settings.auth.secret_key
ALGORITHM = settings.auth.algorithm
ACCESS_TOKEN_EXPIRE_MINUTES = settings.auth.access_token_expire_minutes

POSTGRES_DB = settings.database.db
POSTGRES_USER = settings.database.user
POSTGRES_PASSWORD = settings.database.password
POSTGRES_HOST = settings.database.host
POSTGRES_PORT = settings.database.port

DEFAULT_ADMIN_USERNAME = settings.auth.default_admin_username
DEFAULT_ADMIN_PASSWORD = settings.auth.default_admin_password

WORKSPACE_ROOT = settings.workspace_root
ENABLE_DEV_DB = settings.enable_dev_db

CODEX_SDK_MODEL = settings.codex.sdk_model
CODEX_BIN = settings.codex.bin
CODEX_SDK_PATH = settings.codex.sdk_path
CODEX_TIMEOUT_SECONDS = settings.codex.timeout_seconds
CODEX_WORKDIR = settings.codex.workdir
