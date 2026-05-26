from pydantic import BaseModel, Field


class SourceCreate(BaseModel):
    file_id: str = Field(..., min_length=1)
    space_id: str | None = Field(default=None)
    analysis_requirement: str | None = Field(default=None, max_length=1000)
