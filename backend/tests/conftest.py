import sys
import types
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def ensure_test_stubs() -> None:
    """安装测试环境需要的最小依赖 stub，并把 backend 加入 import path。"""
    if str(BACKEND_ROOT) not in sys.path:
        sys.path.insert(0, str(BACKEND_ROOT))

    if "fastapi" not in sys.modules:
        fastapi = types.ModuleType("fastapi")

        class HTTPException(Exception):
            def __init__(self, status_code=None, detail=None):
                super().__init__(detail)
                self.status_code = status_code
                self.detail = detail

        fastapi.HTTPException = HTTPException
        fastapi.APIRouter = lambda *args, **kwargs: types.SimpleNamespace(
            get=lambda *args, **kwargs: (lambda func: func),
            post=lambda *args, **kwargs: (lambda func: func),
            delete=lambda *args, **kwargs: (lambda func: func),
            include_router=lambda *args, **kwargs: None,
        )
        fastapi.Depends = lambda dependency=None, **kwargs: dependency
        fastapi.Query = lambda default=None, **kwargs: default
        fastapi.status = types.SimpleNamespace(
            HTTP_400_BAD_REQUEST=400,
            HTTP_404_NOT_FOUND=404,
            HTTP_415_UNSUPPORTED_MEDIA_TYPE=415,
            HTTP_422_UNPROCESSABLE_ENTITY=422,
            HTTP_502_BAD_GATEWAY=502,
            HTTP_500_INTERNAL_SERVER_ERROR=500,
        )
        sys.modules["fastapi"] = fastapi

    if "psycopg" not in sys.modules:
        psycopg = types.ModuleType("psycopg")
        psycopg.connect = lambda **kwargs: None
        sys.modules["psycopg"] = psycopg


ensure_test_stubs()
