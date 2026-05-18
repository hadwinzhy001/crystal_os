from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import ensure_default_admin, router as auth_router
from app.config import ENABLE_DEV_DB
from app.sources import router as sources_router
from app.spaces import router as spaces_router
from database.migrations import run_migrations


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Keep local/dev environments self-initializing until we introduce a formal migration service.
    run_migrations()
    ensure_default_admin()
    yield


app = FastAPI(title="Crystal OS API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "backend"}


app.include_router(auth_router)
app.include_router(spaces_router)
app.include_router(sources_router)

if ENABLE_DEV_DB:
    from database.dev_db import router as dev_db_router

    app.include_router(dev_db_router)
