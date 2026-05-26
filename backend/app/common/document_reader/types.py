from dataclasses import dataclass


@dataclass
class DocumentSection:
    """格式 reader 输出的最小公共单位。"""

    index: int
    kind: str
    text: str
    image_count: int = 0
    images: list[dict] | None = None
    metadata: dict | None = None
