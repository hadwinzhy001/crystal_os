"""Text-like reader。"""

from pathlib import Path

from .types import DocumentSection
from .utils import normalize_text


def read_text_like(path: Path) -> tuple[list[DocumentSection], list[str]]:
    """读取纯文本类文件。

    保留小范围编码兜底，避免为了简单文本引入额外重依赖。
    """
    raw = path.read_bytes()
    for encoding in ("utf-8", "utf-8-sig", "gb18030", "latin-1"):
        try:
            text = raw.decode(encoding)
            return [DocumentSection(index=1, kind="document", text=normalize_text(text))], []
        except UnicodeDecodeError:
            continue
    text = raw.decode("utf-8", errors="replace")
    return [DocumentSection(index=1, kind="document", text=normalize_text(text))], ["Decoded text with replacement characters."]
