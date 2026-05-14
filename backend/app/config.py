import os

SECRET_KEY = os.getenv("JWT_SECRET", "dev-secret-change-me")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

POSTGRES_DB = os.getenv("POSTGRES_DB", "crystal_os")
POSTGRES_USER = os.getenv("POSTGRES_USER", "crystal")
POSTGRES_PASSWORD = os.getenv("POSTGRES_PASSWORD", "crystal_dev_password")
POSTGRES_HOST = os.getenv("POSTGRES_HOST", "postgres")
POSTGRES_PORT = os.getenv("POSTGRES_PORT", "5432")

DEFAULT_ADMIN_USERNAME = os.getenv("DEFAULT_ADMIN_USERNAME", "admin")
DEFAULT_ADMIN_PASSWORD = os.getenv("DEFAULT_ADMIN_PASSWORD", "1234abcd")

WORKSPACE_ROOT = os.getenv("WORKSPACE_ROOT", "../workspace")
