"""OCR platform service.

这个模块只负责 OCR provider 的生命周期和调用入口。业务模块可以决定何时调用 OCR、
如何使用 OCR 文本、如何标记 metadata；不要把 document_reader 的业务语义放到这里。
"""

import tempfile
from pathlib import Path

from platform_services.ocr.config import ocr_config


def write_temp_image(image_bytes: bytes, suffix: str) -> Path:
    normalized_suffix = suffix if suffix.startswith(".") else f".{suffix or 'img'}"
    with tempfile.NamedTemporaryFile(prefix="crystal-ocr-", suffix=normalized_suffix, delete=False) as handle:
        handle.write(image_bytes)
        return Path(handle.name)


def normalize_text(text: str) -> str:
    lines = [line.strip() for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    return "\n".join(line for line in lines if line).strip()


from platform_services.ocr.PaddleOCR import provider as paddleocr_provider  # noqa: E402


_RUNNING_PROVIDERS: set[str] = set()
_PROVIDER_ORDER = ("paddleocr",)
_PROVIDERS = {
    "paddleocr": paddleocr_provider,
}


def start_ocr(provider: str = "paddleocr") -> dict:
    """启动 OCR provider。"""
    provider_module = _provider_module(provider)
    available = provider_module.start()
    if available:
        _RUNNING_PROVIDERS.add(provider)
    return {"running": provider in _RUNNING_PROVIDERS, "provider": provider, "available": available}


def stop_ocr(provider: str = "paddleocr") -> dict:
    """停止 OCR provider。"""
    provider_module = _provider_module(provider)
    provider_module.stop()
    _RUNNING_PROVIDERS.discard(provider)
    return {"running": provider in _RUNNING_PROVIDERS, "provider": provider}


def ocr_capabilities() -> dict:
    """返回当前 OCR 平台能力。"""
    provider_capabilities = {
        name: provider.capabilities(running=name in _RUNNING_PROVIDERS)
        for name, provider in _PROVIDERS.items()
    }
    return {
        "available": any(provider["available"] for provider in provider_capabilities.values()),
        "running": bool(_RUNNING_PROVIDERS),
        "providers": provider_capabilities,
        "default_provider": _default_provider(),
        "config": ocr_config(),
    }


def ocr_image_bytes(
    image_bytes: bytes,
    suffix: str,
    warnings: list[str],
    context: str,
    provider: str | None = None,
    options: dict | None = None,
) -> str:
    """对图片二进制执行 OCR，失败时只追加 warning，不中断调用方业务。"""
    providers = [provider] if provider else list(_PROVIDER_ORDER)
    for candidate in providers:
        provider_module = _provider_module(candidate)
        if not provider_module.available():
            if provider:
                reason = getattr(provider_module, "unavailable_reason", lambda: "not available")()
                warnings.append(f"{context} OCR provider '{candidate}' is not available: {reason}")
            continue
        text = provider_module.recognize_image(image_bytes, suffix, warnings, context, options=options)
        if text:
            return text
    return ""


def _provider_module(provider: str):
    try:
        return _PROVIDERS[provider]
    except KeyError as exc:
        raise ValueError(f"Unsupported OCR provider: {provider}") from exc


def _default_provider() -> str | None:
    for provider in _PROVIDER_ORDER:
        if _PROVIDERS[provider].available():
            return provider
    return None
