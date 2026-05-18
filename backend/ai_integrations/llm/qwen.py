import os
from dataclasses import dataclass


@dataclass(frozen=True)
class QwenSettings:
    api_key: str
    base_url: str
    model: str


def get_qwen_settings() -> QwenSettings:
    return QwenSettings(
        api_key=os.getenv("QWEN_API_KEY", ""),
        base_url=os.getenv("QWEN_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1"),
        model=os.getenv("QWEN_MODEL", "qwen-plus"),
    )
