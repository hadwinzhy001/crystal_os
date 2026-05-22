import re


def slugify_space_name(name: str) -> str:
    """把 Space 名称转换成可用于 URL、目录名和 workspace path 的 slug。"""
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "space"
