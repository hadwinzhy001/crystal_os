"""OCR configuration loader."""

from functools import lru_cache
from pathlib import Path

import yaml

CONFIG_PATH = Path(__file__).with_name("config.yaml")


@lru_cache(maxsize=1)
def ocr_config() -> dict:
    """读取 OCR 默认配置。"""
    with CONFIG_PATH.open("r", encoding="utf-8") as handle:
        return yaml.safe_load(handle) or {}


def provider_config(provider: str) -> dict:
    """返回指定 provider 的配置副本，避免调用方修改缓存对象。"""
    value = ocr_config().get(provider, {})
    return dict(value) if isinstance(value, dict) else {}
