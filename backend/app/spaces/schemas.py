from pydantic import BaseModel, Field

SPACE_ICONS = {
    "folder",
    "rocket",
    "database",
    "kanban",
    "code",
    "palette",
    "briefcase",
    "users",
    "compass",
    "portal",
}


class SpaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)
    icon: str = Field(default="folder", max_length=64)


class SpaceUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
