from pydantic import BaseModel, Field


class InitUploadRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    size: int = Field(..., ge=1)
    mime_type: str = Field(default="application/octet-stream", min_length=1, max_length=255)
    biz_type: str = Field(default="source", min_length=1, max_length=64)
    biz_id: str | None = Field(default=None, max_length=128)


class CompleteUploadRequest(BaseModel):
    object_key: str = Field(..., min_length=1, max_length=512)
    filename: str = Field(..., min_length=1, max_length=255)
    size: int = Field(..., ge=1)
    mime_type: str = Field(default="application/octet-stream", min_length=1, max_length=255)
    biz_type: str = Field(default="source", min_length=1, max_length=64)
    biz_id: str | None = Field(default=None, max_length=128)
    analysis_requirement: str | None = Field(default=None, max_length=1000)
    etag: str | None = Field(default=None, max_length=128)
