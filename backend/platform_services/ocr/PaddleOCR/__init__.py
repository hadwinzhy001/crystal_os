"""PaddleOCR provider."""

from .provider import (
    available,
    capabilities,
    recognize_image,
    start,
    stop,
)

__all__ = ["available", "capabilities", "recognize_image", "start", "stop"]
