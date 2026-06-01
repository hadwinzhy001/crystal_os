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
    codex_cwd: str | None = Field(default=None, max_length=1000)
    codex_sandbox: str = Field(default="workspace_write", max_length=32)
    codex_approval_mode: str = Field(default="deny_all", max_length=32)
    codex_memory_enabled: bool = True


class SpaceUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
