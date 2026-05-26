"""HTTP router for OCR test/debug pages."""

from collections.abc import Callable

from fastapi import APIRouter, Depends, File, Query, UploadFile

from platform_services.ocr.schemas import OCRLifecycleResponse, OCRRecognizeResponse
from platform_services.ocr.service import ocr_capabilities, ocr_image_bytes, start_ocr, stop_ocr


def create_router(current_user_dependency: Callable) -> APIRouter:
    router = APIRouter(prefix="/ocr", tags=["ocr"])
    dependency = Depends(current_user_dependency)

    @router.get("/capabilities")
    def capabilities(current_user: dict = dependency):  # noqa: B008
        return ocr_capabilities()

    @router.post("/providers/{provider}/start", response_model=OCRLifecycleResponse)
    def start_provider(provider: str, current_user: dict = dependency):  # noqa: B008
        return start_ocr(provider)

    @router.post("/providers/{provider}/stop", response_model=OCRLifecycleResponse)
    def stop_provider(provider: str, current_user: dict = dependency):  # noqa: B008
        return stop_ocr(provider)

    @router.post("/recognize", response_model=OCRRecognizeResponse)
    async def recognize(
        file: UploadFile = File(...),
        provider: str | None = Query(default=None),
        text_detection_model_name: str | None = Query(default=None),
        text_recognition_model_name: str | None = Query(default=None),
        text_det_limit_side_len: int | None = Query(default=None),
        text_det_limit_type: str | None = Query(default=None),
        current_user: dict = dependency,  # noqa: B008
    ):
        image_bytes = await file.read()
        warnings: list[str] = []
        suffix = f".{(file.filename or '').rsplit('.', 1)[-1]}" if "." in (file.filename or "") else ""
        options = {
            key: value
            for key, value in {
                "text_detection_model_name": text_detection_model_name,
                "text_recognition_model_name": text_recognition_model_name,
                "text_det_limit_side_len": text_det_limit_side_len,
                "text_det_limit_type": text_det_limit_type,
            }.items()
            if value
        }
        text = ocr_image_bytes(
            image_bytes,
            suffix,
            warnings,
            file.filename or "uploaded image",
            provider=provider,
            options=options or None,
        )
        return {"provider": provider, "text": text, "warnings": warnings}

    return router
