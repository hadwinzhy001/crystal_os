"""document_reader 内部共享工具。"""

import json
import re
import uuid
from pathlib import Path


def module_available(module_name: str) -> bool:
    try:
        __import__(module_name)
        return True
    except ImportError:
        return False


def atomic_write_json(path: Path, payload: dict | list) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
    try:
        temp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        temp_path.replace(path)
    finally:
        temp_path.unlink(missing_ok=True)


def normalize_text(text: str) -> str:
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    return "\n".join(line for line in lines if line).strip()


def section_text(text: str, label: str, index: int, image_count: int) -> str:
    normalized = normalize_text(text)
    if normalized:
        return normalized
    if image_count:
        return f"[{label} {index} contains {image_count} image(s) but no extractable text.]"
    return ""


def has_non_placeholder_text(text: str) -> bool:
    normalized = text.strip()
    if not normalized:
        return False
    return not re.fullmatch(r"\[[^\]]+ contains \d+ image\(s\) but no extractable text\.\]", normalized)


def real_text_length(text: str) -> int:
    if not has_non_placeholder_text(text):
        return 0
    return len(text)


def dedupe_preserve_order(values: list[str]) -> list[str]:
    seen = set()
    deduped = []
    for value in values:
        if value in seen:
            continue
        seen.add(value)
        deduped.append(value)
    return deduped
