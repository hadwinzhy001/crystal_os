import os
from dataclasses import dataclass


@dataclass(frozen=True)
class OpenAISettings:
    api_key: str
    base_url: str
    model: str


def get_openai_settings() -> OpenAISettings:
    return OpenAISettings(
        api_key=os.getenv("OPENAI_API_KEY", ""),
        base_url=os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1"),
        model=os.getenv("OPENAI_MODEL", "gpt-5.5"),
    )
