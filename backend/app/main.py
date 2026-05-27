from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import ensure_default_admin, router as auth_router
from app.workbench import router as workbench_router
from app.common import router as common_router
from app.ocr import router as ocr_router
from app.spaces import router as spaces_router
from app.sources import router as sources_router
from core.config import ENABLE_DEV_DB
from database.migrations import run_migrations
from platform_services.harness.codex import codex_session_manager

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 本地和开发环境先由应用启动时自初始化，后续再按需要替换为独立迁移服务。
    run_migrations()
    ensure_default_admin()
    try:
        # Harness workbench 目前默认使用 Codex adapter，启动时预加载以避免首条消息承担 SDK/app-server 冷启动。
        codex_session_manager.preload_client()
    except Exception:
        logger.exception("Harness workbench runtime preload failed; first workbench request will retry initialization.")
    yield


app = FastAPI(title="Crystal OS API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "backend"}


app.include_router(auth_router, prefix="/api")
app.include_router(common_router, prefix="/api/app")
app.include_router(workbench_router, prefix="/api/app")
app.include_router(spaces_router, prefix="/api/app")
app.include_router(sources_router, prefix="/api/app")
app.include_router(ocr_router, prefix="/api/platform")

if ENABLE_DEV_DB:
    from database.dev_db import router as dev_db_router

    app.include_router(dev_db_router, prefix="/api/platform")
