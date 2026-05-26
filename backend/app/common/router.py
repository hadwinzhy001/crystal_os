from fastapi import APIRouter

from app.common.file_manager import router as file_manager_router

router = APIRouter(prefix="/common", tags=["common"])
router.include_router(file_manager_router)
