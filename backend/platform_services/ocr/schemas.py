from pydantic import BaseModel


class OCRLifecycleResponse(BaseModel):
    running: bool
    provider: str
    available: bool | None = None


class OCRRecognizeResponse(BaseModel):
    provider: str | None = None
    text: str
    warnings: list[str]
