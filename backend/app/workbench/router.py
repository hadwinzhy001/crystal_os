from fastapi import APIRouter

from app.auth import get_current_user
from platform_services.harness.codex.api import create_adapter_router

default_adapter_router = create_adapter_router(get_current_user)

router = APIRouter(prefix="/workbench/harness", tags=["workbench"])
router.include_router(default_adapter_router)
