from app.auth import get_current_user
from platform_services.ocr.router import create_router

router = create_router(get_current_user)
