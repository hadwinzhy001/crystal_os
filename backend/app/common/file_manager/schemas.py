from pydantic import BaseModel, Field


class InitUploadRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    size: int = Field(..., ge=1)
    mime_type: str = Field(default="application/octet-stream", min_length=1, max_length=255)


class CompleteUploadRequest(BaseModel):
    object_key: str = Field(..., min_length=1, max_length=512)
    filename: str = Field(..., min_length=1, max_length=255)
    size: int = Field(..., ge=1)
    mime_type: str = Field(default="application/octet-stream", min_length=1, max_length=255)
    etag: str | None = Field(default=None, max_length=128)
