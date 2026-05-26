"""PaddleOCR provider implementation."""

from collections.abc import Mapping
from io import BytesIO
import math
import threading

from platform_services.ocr.config import provider_config
from platform_services.ocr.service import normalize_text, write_temp_image


_ENGINE = None
_ENGINES = {}
_IMPORT_ERROR = None
_ENGINE_LOCK = threading.Lock()
_MODEL_ROOT = "/app/model/ocr/paddleocr/official_models"
_MODEL_NAMES = {
    "PP-OCRv5_mobile_det": "PP-OCRv5_mobile_det",
    "PP-OCRv5_server_det": "PP-OCRv5_server_det",
    "PP-OCRv5_mobile_rec": "PP-OCRv5_mobile_rec",
    "PP-OCRv5_server_rec": "PP-OCRv5_server_rec",
}


def available() -> bool:
    global _IMPORT_ERROR
    try:
        import paddleocr  # noqa: F401

        _IMPORT_ERROR = None
        return True
    except ImportError as exc:
        _IMPORT_ERROR = str(exc)
        return False


def start() -> bool:
    if not available():
        return False
    _engine()
    return True


def stop() -> None:
    # PaddleOCR keeps model state in-process; retain it to avoid cold starts.
    return None


def capabilities(running: bool = False) -> dict:
    is_available = available()
    config = provider_config("paddleocr")
    init_params = config.get("init_params", {})
    capability = {
        "available": is_available,
        "running": running,
        "deployment": "local",
        "package": "paddleocr",
        "model": init_params.get("ocr_version", "PP-OCRv5"),
        "model_options": {
            "text_detection": ["PP-OCRv5_mobile_det", "PP-OCRv5_server_det"],
            "text_recognition": ["PP-OCRv5_mobile_rec", "PP-OCRv5_server_rec"],
        },
        "config": config,
    }
    if not is_available and _IMPORT_ERROR:
        capability["error"] = _IMPORT_ERROR
    return capability


def unavailable_reason() -> str:
    available()
    return _IMPORT_ERROR or "not installed"


def recognize_image(image_bytes: bytes, suffix: str, warnings: list[str], context: str, options: dict | None = None) -> str:
    temp_path = None
    try:
        temp_path = write_temp_image(_preprocess_image_bytes(image_bytes), suffix or ".png")
        result = _engine(options).predict(str(temp_path))
        return normalize_text(_result_text(result))
    except Exception as exc:
        warnings.append(f"{context} PaddleOCR failed: {exc}")
        return ""
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)


def _engine(options: dict | None = None):
    global _ENGINE
    params = _init_params(options)
    cache_key = _cache_key(params)
    if not options and _ENGINE is not None:
        return _ENGINE
    if cache_key in _ENGINES:
        return _ENGINES[cache_key]

    with _ENGINE_LOCK:
        if cache_key in _ENGINES:
            return _ENGINES[cache_key]
        from paddleocr import PaddleOCR

        engine = PaddleOCR(**params)
        _ENGINES[cache_key] = engine
        if not options:
            _ENGINE = engine
        return engine


def _init_params(options: dict | None = None) -> dict:
    params = dict(provider_config("paddleocr").get("init_params") or {})
    params.update(_model_params(options))
    return params


def _model_params(options: dict | None) -> dict:
    if not options:
        return {}

    params = {}
    det_model = options.get("text_detection_model_name")
    rec_model = options.get("text_recognition_model_name")
    det_limit_side_len = options.get("text_det_limit_side_len")
    det_limit_type = options.get("text_det_limit_type")
    if det_model:
        params["text_detection_model_name"] = _validate_model_name(det_model, "det")
        params["text_detection_model_dir"] = f"{_MODEL_ROOT}/{det_model}"
    if rec_model:
        params["text_recognition_model_name"] = _validate_model_name(rec_model, "rec")
        params["text_recognition_model_dir"] = f"{_MODEL_ROOT}/{rec_model}"
    if det_limit_side_len:
        params["text_det_limit_side_len"] = int(det_limit_side_len)
    if det_limit_type:
        params["text_det_limit_type"] = det_limit_type
    return params


def _validate_model_name(model_name: str, kind: str) -> str:
    if model_name not in _MODEL_NAMES:
        raise ValueError(f"Unsupported PaddleOCR model: {model_name}")
    if kind == "det" and not model_name.endswith("_det"):
        raise ValueError(f"Unsupported PaddleOCR detection model: {model_name}")
    if kind == "rec" and not model_name.endswith("_rec"):
        raise ValueError(f"Unsupported PaddleOCR recognition model: {model_name}")
    return model_name


def _cache_key(params: dict) -> tuple:
    return tuple(sorted(params.items()))


def _preprocess_image_bytes(image_bytes: bytes) -> bytes:
    config = provider_config("paddleocr").get("preprocess", {})
    min_side_target = int(config.get("small_image_min_side") or 0)
    max_scale = float(config.get("small_image_max_scale") or 1)
    if min_side_target <= 0 or max_scale <= 1:
        return image_bytes

    try:
        from PIL import Image

        with Image.open(BytesIO(image_bytes)) as image:
            width, height = image.size
            min_side = min(width, height)
            if min_side <= 0 or min_side >= min_side_target:
                return image_bytes

            scale = min(max_scale, max(1, math.ceil(min_side_target / min_side)))
            if scale <= 1:
                return image_bytes

            resized = image.convert("RGB").resize((round(width * scale), round(height * scale)), Image.Resampling.LANCZOS)
            output = BytesIO()
            resized.save(output, format="PNG")
            return output.getvalue()
    except Exception:
        return image_bytes


def _result_text(result) -> str:
    parts: list[str] = []
    _collect_text(result, parts)
    return "\n".join(parts)


def _collect_text(value, parts: list[str]) -> None:
    if value is None:
        return
    if isinstance(value, str):
        if value:
            parts.append(value)
        return
    if isinstance(value, Mapping):
        for key in ("rec_texts", "texts"):
            texts = value.get(key)
            if isinstance(texts, (list, tuple)):
                parts.extend(str(text) for text in texts if text)
                return
        for key in ("res", "result", "data", "ocr_res"):
            if key in value:
                _collect_text(value[key], parts)
                return
        return

    json_value = getattr(value, "json", None)
    if isinstance(json_value, Mapping):
        _collect_text(json_value, parts)
        return
    for attr in ("rec_texts", "texts"):
        texts = getattr(value, attr, None)
        if isinstance(texts, (list, tuple)):
            parts.extend(str(text) for text in texts if text)
            return

    if isinstance(value, (list, tuple)):
        for item in value:
            if isinstance(item, (list, tuple)) and len(item) >= 2 and isinstance(item[1], (str, tuple, list)):
                _collect_text(item[1], parts)
            else:
                _collect_text(item, parts)
