"""OCR platform service entrypoints."""

from .service import (
    ocr_capabilities,
    ocr_image_bytes,
    start_ocr,
    stop_ocr,
)

__all__ = [
    "ocr_capabilities",
    "ocr_image_bytes",
    "start_ocr",
    "stop_ocr",
]
