"""PDF reader。

使用 PyMuPDF 处理 PDF 文本和图片元数据。需要 OCR 时，本模块只负责把页面渲染成图片，
再交给 platform_services.ocr；这里不承载具体 OCR provider。
"""

from pathlib import Path

import pymupdf
from fastapi import HTTPException, status
from platform_services.ocr import ocr_image_bytes

from .types import DocumentSection
from .utils import has_non_placeholder_text, section_text


def read_pdf(path: Path) -> tuple[list[DocumentSection], list[str]]:
    """读取 PDF 并返回按页组织的 sections。"""
    warnings: list[str] = []
    sections = read_pdf_with_pymupdf(path, warnings)
    if _sections_have_real_text(sections):
        return sections, warnings
    if sections:
        warnings.append("PDF has image-only pages; text will require OCR before semantic search is complete.")
        return sections, warnings
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail=_pdf_failure_detail(warnings),
    )


def read_pdf_with_pymupdf(path: Path, warnings: list[str]) -> list[DocumentSection]:
    """通过 PyMuPDF 读取页面文本和嵌入图片元数据。"""
    try:
        doc = pymupdf.open(str(path))
    except Exception as exc:
        warnings.append(f"PyMuPDF could not open PDF: {exc}")
        return []

    try:
        if bool(getattr(doc, "needs_pass", False)) or bool(getattr(doc, "is_encrypted", False)):
            warnings.append("PDF is encrypted or permission-protected; text extraction may be incomplete.")

        sections: list[DocumentSection] = []
        for page_index in range(getattr(doc, "page_count", 0)):
            try:
                page = doc.load_page(page_index)
            except Exception as exc:
                warnings.append(f"Page {page_index + 1} could not be loaded by PyMuPDF: {exc}")
                continue

            try:
                text = page.get_text("text") or ""
            except Exception as exc:
                warnings.append(f"Page {page_index + 1} text extraction failed: {exc}")
                text = ""
            images = _pymupdf_page_images(doc, page)
            ocr_applied = False
            # PyMuPDF 的普通文本抽取对扫描件会返回空；只有图片页才尝试 OCR。
            if images and not has_non_placeholder_text(text):
                ocr_text = _pymupdf_page_image_ocr_text(page, page_index + 1, warnings)
                if has_non_placeholder_text(ocr_text):
                    text = ocr_text
                    ocr_applied = True
            sections.append(
                DocumentSection(
                    index=page_index + 1,
                    kind="page",
                    text=section_text(text, "Page", page_index + 1, len(images)),
                    image_count=len(images),
                    images=images,
                    metadata={"ocr_applied": ocr_applied},
                )
            )
        return sections
    finally:
        try:
            doc.close()
        except Exception:
            pass


def _pymupdf_page_images(doc, page) -> list[dict]:
    """提取页面引用到的 raster image 元数据。

    这里只记录可用于索引和前端提示的轻量信息，不保存图片二进制。
    """
    try:
        image_refs = page.get_images(full=True)
    except Exception:
        return []

    images = []
    seen_xrefs = set()
    for image_ref in image_refs:
        xref = _optional_int(image_ref[0] if len(image_ref) > 0 else None)
        if xref is not None and xref in seen_xrefs:
            continue
        if xref is not None:
            seen_xrefs.add(xref)
        width = _optional_int(image_ref[2] if len(image_ref) > 2 else None)
        height = _optional_int(image_ref[3] if len(image_ref) > 3 else None)
        name = image_ref[7] if len(image_ref) > 7 and image_ref[7] else (f"xref:{xref}" if xref is not None else None)
        images.append(
            {
                "name": name,
                "xref": xref,
                "content_type": _pymupdf_image_content_type(doc, xref),
                "width": width,
                "height": height,
            }
        )
    return images


def _pymupdf_page_image_ocr_text(page, page_number: int, warnings: list[str]) -> str:
    """把 PDF 页面渲染成图片，再交给通用 OCR 平台服务识别。"""
    try:
        pixmap = page.get_pixmap(dpi=200, alpha=False)
        image_bytes = pixmap.tobytes("png")
    except Exception as exc:
        warnings.append(f"Page {page_number} OCR render failed: {exc}")
        return ""
    return ocr_image_bytes(image_bytes, ".png", warnings, f"Page {page_number}")


def _pymupdf_image_content_type(doc, xref: int | None) -> str | None:
    if xref is None:
        return None
    try:
        image = doc.extract_image(xref)
    except Exception:
        return None
    return _image_content_type_from_extension(image.get("ext"))


def _image_content_type_from_extension(extension: str | None) -> str | None:
    ext = (extension or "").lower().lstrip(".")
    return {
        "apng": "image/apng",
        "bmp": "image/bmp",
        "gif": "image/gif",
        "jbig2": "image/jbig2",
        "jp2": "image/jp2",
        "jpeg": "image/jpeg",
        "jpg": "image/jpeg",
        "png": "image/png",
        "tif": "image/tiff",
        "tiff": "image/tiff",
        "webp": "image/webp",
    }.get(ext)


def _optional_int(value) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _sections_have_real_text(sections: list[DocumentSection]) -> bool:
    return any(has_non_placeholder_text(section.text) for section in sections)


def _pdf_failure_detail(warnings: list[str]) -> str:
    """把底层 warning 收敛成用户可理解的 422 错误。"""
    warning_text = " ".join(warnings).lower()
    if "encrypted" in warning_text or "permission-protected" in warning_text or "not been decrypted" in warning_text:
        return "PDF text extraction failed because the file appears encrypted or permission-protected. Provide an unlocked PDF or remove copy/extraction restrictions."
    return "PDF text extraction failed. Install PyMuPDF or provide a text-based PDF."
