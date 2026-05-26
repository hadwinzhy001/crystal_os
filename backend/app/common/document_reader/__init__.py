from . import core, excel, pdf, ppt, text
from .core import (
    content_flags_for_sections,
    document_type,
    download_source_to_temp,
    is_supported_document,
    load_reading,
    reader_capabilities,
    read_document,
    reading_path,
    reading_root,
    source_metadata,
    write_reading,
)
from .core import settings
from .ppt import shutil, subprocess
from .core import content_flags_for_sections as _content_flags
from .core import document_type as _document_type
from .core import source_metadata as _source_metadata
from .pdf import read_pdf as _read_pdf
from .pdf import read_pdf_with_pymupdf as _read_pdf_with_pymupdf
from .ppt import read_ppt as _read_ppt
from .ppt import read_pptx as _read_pptx
from .excel import read_excel as _read_excel
from .text import read_text_like as _read_text_like
from .types import DocumentSection
from .utils import atomic_write_json as _atomic_write_json
from .utils import has_non_placeholder_text as _has_non_placeholder_text
from .utils import module_available as _module_available
from .utils import normalize_text as _normalize_text
from .utils import real_text_length as _real_text_length
from .utils import section_text as _section_text

__all__ = [
    "DocumentSection",
    "content_flags_for_sections",
    "document_type",
    "download_source_to_temp",
    "is_supported_document",
    "load_reading",
    "reader_capabilities",
    "read_document",
    "reading_path",
    "reading_root",
    "source_metadata",
    "write_reading",
]
