"""文档读取调度层。

本模块只处理应用层语义：文件类型识别、reader 分发和阅读结果持久化。
具体格式解析放在同目录下的 pdf/ppt/excel/text 模块中。
"""

import json
import re
import shutil
import tempfile
import urllib.request
from pathlib import Path

from fastapi import HTTPException, status
from platform_services.ocr import ocr_capabilities

from core.settings import settings

from .excel import read_excel
from .pdf import read_pdf
from .ppt import read_ppt, read_pptx
from .text import read_text_like
from .types import DocumentSection
from .utils import atomic_write_json, has_non_placeholder_text, module_available, real_text_length


_TEXT_LIKE_SUFFIXES = {".txt", ".md", ".markdown", ".json", ".log"}
_SPREADSHEET_SUFFIXES = {".csv", ".xls", ".xlsx"}
_PDF_MIME_TYPES = {"application/pdf"}
_LEGACY_POWERPOINT_SUFFIXES = {".pot", ".pps", ".ppt"}
_OOXML_POWERPOINT_SUFFIXES = {".potm", ".potx", ".ppsm", ".ppsx", ".pptm", ".pptx"}
_PPT_MIME_TYPES = {
    "application/mspowerpoint",
    "application/powerpoint",
    "application/vnd.ms-powerpoint",
    "application/x-mspowerpoint",
}
_PPTX_MIME_TYPES = {
    "application/vnd.ms-powerpoint.presentation.macroenabled.12",
    "application/vnd.ms-powerpoint.slideshow.macroenabled.12",
    "application/vnd.ms-powerpoint.template.macroenabled.12",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.openxmlformats-officedocument.presentationml.slideshow",
    "application/vnd.openxmlformats-officedocument.presentationml.template",
}
_TEXT_LIKE_MIME_TYPES = {"text/plain", "text/markdown", "application/json"}
_SPREADSHEET_MIME_TYPES = {
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/csv",
}


def reading_root() -> Path:
    root = Path(settings.workspace_root).expanduser().resolve() / "sources" / "readings"
    root.mkdir(parents=True, exist_ok=True)
    return root


def reading_path(source_id: str) -> Path:
    return reading_root() / reading_relpath(source_id).name


def reading_relpath(source_id: str) -> Path:
    artifact_id = re.sub(r"[^A-Za-z0-9._-]+", "_", source_id)[:128] or "source"
    return Path("sources") / "readings" / f"{artifact_id}.json"


def load_reading(source_id: str) -> dict | None:
    path = reading_path(source_id)
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return None


def write_reading(source_id: str, payload: dict) -> dict:
    path = reading_path(source_id)
    atomic_write_json(path, payload)
    return payload


def is_supported_document(filename: str, mime_type: str | None = None) -> bool:
    return document_type(filename, mime_type) is not None


def document_type(filename: str, mime_type: str | None = None) -> str | None:
    """根据文件名和 MIME type 判断 reader 类型。

    后缀优先照顾用户可见文件名，MIME type 用来支持无扩展名上传。
    """
    suffix = Path(filename or "").suffix.lower()
    normalized_mime = (mime_type or "").split(";", 1)[0].strip().lower()
    if suffix == ".pdf" or normalized_mime in _PDF_MIME_TYPES:
        return "pdf"
    if suffix in _OOXML_POWERPOINT_SUFFIXES or normalized_mime in _PPTX_MIME_TYPES:
        return "pptx"
    if suffix in _LEGACY_POWERPOINT_SUFFIXES or normalized_mime in _PPT_MIME_TYPES:
        return "ppt"
    if suffix in _SPREADSHEET_SUFFIXES or normalized_mime in _SPREADSHEET_MIME_TYPES:
        return "excel"
    if suffix in _TEXT_LIKE_SUFFIXES or normalized_mime in _TEXT_LIKE_MIME_TYPES:
        return "text"
    return None


def reader_capabilities() -> dict:
    """返回运行时可用能力，供前端或诊断接口展示。

    这里报告的是当前环境真实依赖情况，例如 LibreOffice 和 PaddleOCR 是否可用。
    """
    pymupdf_available = module_available("pymupdf")
    python_pptx_available = module_available("pptx")
    openpyxl_available = module_available("openpyxl")
    xlrd_available = module_available("xlrd")
    libreoffice_path = shutil.which("libreoffice")
    ocr = ocr_capabilities()
    return {
        "supported_extensions": sorted([".pdf", *_LEGACY_POWERPOINT_SUFFIXES, *_OOXML_POWERPOINT_SUFFIXES, *_SPREADSHEET_SUFFIXES, *_TEXT_LIKE_SUFFIXES]),
        "pdf": {
            "available": pymupdf_available,
            "pymupdf": pymupdf_available,
            "pypdf": False,
            "pdftotext": False,
            "builtin_uncompressed_text": False,
            "builtin_flate_text": False,
            "builtin_image_metadata": False,
            "ocr": ocr["available"],
            "ocr_engine": ocr["default_provider"],
            "ocr_path": None,
            "ocr_languages": [],
            "coverage": "PyMuPDF extracts page text and image metadata, and delegates image-only OCR to platform_services.ocr; pypdf, pdftotext, and the previous built-in PDF parser are no longer used.",
        },
        "pptx": {
            "available": True,
            "python_pptx": python_pptx_available,
            "ooxml_fallback": True,
        },
        "ppt": {
            "available": bool(libreoffice_path),
            "libreoffice": bool(libreoffice_path),
            "libreoffice_path": libreoffice_path,
        },
        "excel": {
            "available": True,
            "csv": True,
            "openpyxl": openpyxl_available,
            "xlrd": xlrd_available,
            "coverage": "CSV uses Python's csv parser; XLSX uses openpyxl; XLS uses xlrd when installed.",
        },
    }


def read_document(source: dict, local_path: Path) -> dict:
    """读取单个源文件并转换成统一 payload。

    格式 reader 只返回 DocumentSection；这里负责补齐 source metadata、OCR 标记
    和内容统计等项目内约定。
    """
    filename = source.get("filename") or local_path.name
    source_id = source.get("id")
    doc_type = document_type(filename, source.get("mime_type"))
    if doc_type == "pdf":
        sections, warnings = read_pdf(local_path)
    elif doc_type == "pptx":
        sections, warnings = read_pptx(local_path)
    elif doc_type == "ppt":
        sections, warnings = read_ppt(local_path)
    elif doc_type == "excel":
        sections, warnings = read_excel(local_path, source.get("mime_type"))
    elif doc_type == "text":
        sections, warnings = read_text_like(local_path)
    else:
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Unsupported source document type")

    text_chars = sum(real_text_length(section.text) for section in sections)
    image_count = sum(section.image_count for section in sections)
    content_flags = content_flags_for_sections(sections, text_chars, image_count)
    return {
        "source_id": source_id,
        "filename": filename,
        "source_metadata": source_metadata(source),
        "document_type": doc_type,
        "status": "ready",
        "section_count": len(sections),
        "text_chars": text_chars,
        "image_count": image_count,
        "content_flags": content_flags,
        "warnings": warnings,
        "sections": [
            {
                "index": section.index,
                "kind": section.kind,
                "text": section.text,
                "image_count": section.image_count,
                "images": section.images or [],
                "metadata": section.metadata or {},
                "has_text": has_non_placeholder_text(section.text),
                "needs_ocr": section.image_count > 0 and not has_non_placeholder_text(section.text),
            }
            for section in sections
        ],
    }


def source_metadata(source: dict) -> dict:
    return {
        "space_id": source.get("space_id"),
        "uploaded_by": source.get("uploaded_by"),
        "object_key": source.get("object_key"),
        "mime_type": source.get("mime_type"),
    }


def content_flags_for_sections(sections: list[DocumentSection], text_chars: int, image_count: int) -> dict:
    """汇总内容特征，用于前端提示和后续 OCR/索引状态判断。"""
    image_only_sections = [
        {"kind": section.kind, "index": section.index, "image_count": section.image_count}
        for section in sections
        if section.image_count > 0 and not has_non_placeholder_text(section.text)
    ]
    return {
        "has_text": text_chars > 0,
        "has_images": image_count > 0,
        "image_only": image_count > 0 and len(image_only_sections) == len(sections),
        "needs_ocr": bool(image_only_sections),
        "image_only_sections": image_only_sections,
    }


def download_source_to_temp(source: dict, signed_url: str) -> Path:
    suffix = Path(source.get("filename") or "").suffix
    handle = tempfile.NamedTemporaryFile(prefix="crystal-source-", suffix=suffix, delete=False)
    path = Path(handle.name)
    handle.close()
    try:
        with urllib.request.urlopen(signed_url, timeout=60) as response, path.open("wb") as output:
            shutil.copyfileobj(response, output)
    except Exception as exc:
        path.unlink(missing_ok=True)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Failed to download source file for reading: {exc}") from exc
    return path
