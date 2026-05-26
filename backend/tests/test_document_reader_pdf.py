import sys
import tempfile
import types
from pathlib import Path
from unittest import mock

import pytest

from document_reader_helpers import DocumentReaderTestMixin, FakePyMuPDFPage, document_reader, file_manager_service


class TestDocumentReaderPdf(DocumentReaderTestMixin):
    def test_extensionless_pdf_uses_mime_type_dispatch(self):
        """验证无扩展名 PDF 可通过 MIME type 分发。"""
        with mock.patch.object(document_reader.core, "read_pdf", return_value=([document_reader.DocumentSection(index=1, kind="page", text="PDF text")], [])) as read_pdf:
            payload = document_reader.read_document({"id": "mime-pdf", "filename": "upload", "mime_type": "application/pdf"}, Path("upload"))

        assert payload["document_type"] == "pdf"
        read_pdf.assert_called_once()

    def test_image_only_section_keeps_content_flags(self):
        """验证纯图片 section 会保留内容标记。"""
        sections = [document_reader.DocumentSection(index=3, kind="page", text="[Page 3 contains 2 image(s) but no extractable text.]", image_count=2)]
        flags = document_reader.content_flags_for_sections(sections, text_chars=0, image_count=2)

        assert flags["needs_ocr"]
        assert flags["image_only"]
        assert flags["image_only_sections"] == [{"kind": "page", "index": 3, "image_count": 2}]

    def test_content_flags_mark_image_only_documents_for_ocr(self):
        """验证纯图片文档会标记为需要 OCR。"""
        sections = [
            document_reader.DocumentSection(
                index=1,
                kind="slide",
                text="[Slide 1 contains 1 image(s) but no extractable text.]",
                image_count=1,
                images=[{"target": "../media/image1.jpg", "content_type": "image/jpeg"}],
            )
        ]

        flags = document_reader._content_flags(sections, text_chars=document_reader._real_text_length(sections[0].text), image_count=1)

        assert not flags["has_text"]
        assert flags["has_images"]
        assert flags["needs_ocr"]
        assert flags["image_only"]
        assert flags["image_only_sections"][0]["index"] == 1

    def test_image_placeholder_section_is_not_marked_as_text(self):
        """验证图片占位文本不计为真实文本。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            text_path = Path(temp_dir) / "scan.txt"
            text_path.write_text("[Page 1 contains 1 image(s) but no extractable text.]", encoding="utf-8")
            payload = document_reader.read_document({"id": "scan", "filename": "scan.txt"}, text_path)

        assert not payload["sections"][0]["has_text"]

    def test_pdf_reader_uses_pymupdf_for_text_and_image_metadata(self):
        """验证 PDF reader 使用 PyMuPDF 提取文本和图片元数据。"""
        fake_pymupdf = self._fake_pymupdf_module(
            [
                FakePyMuPDFPage(
                    text="PyMuPDF page text",
                    images=[(10, 0, 800, 600, 8, "DeviceRGB", "", "Im1", "DCTDecode")],
                )
            ],
            image_extensions={10: "jpeg"},
        )
        with mock.patch.object(document_reader.pdf, "pymupdf", fake_pymupdf):
            sections, warnings = document_reader._read_pdf(Path("fake.pdf"))

        assert sections[0].text == "PyMuPDF page text"
        assert sections[0].image_count == 1
        assert sections[0].images[0]["name"] == "Im1"
        assert sections[0].images[0]["content_type"] == "image/jpeg"
        assert warnings == []

    def test_pdf_reader_marks_pymupdf_image_only_pages_for_ocr(self):
        """验证 PyMuPDF 读取到纯图片页时会标记 OCR 需求。"""
        fake_pymupdf = self._fake_pymupdf_module(
            [FakePyMuPDFPage(text="", images=[(11, 0, 640, 480, 8, "DeviceRGB", "", "ImScan", "DCTDecode")])],
            image_extensions={11: "jpeg"},
        )
        with mock.patch.object(document_reader.pdf, "pymupdf", fake_pymupdf):
            payload = document_reader.read_document({"id": "pdf-scan", "filename": "scan.pdf", "mime_type": "application/pdf"}, Path("scan.pdf"))

        assert payload["section_count"] == 1
        assert payload["image_count"] == 1
        assert payload["content_flags"]["needs_ocr"]
        assert payload["sections"][0]["needs_ocr"]
        assert "no extractable text" in payload["sections"][0]["text"]
        assert payload["sections"][0]["images"][0]["content_type"] == "image/jpeg"

    def test_pdf_reader_ocr_text_clears_needs_ocr_for_image_only_pages(self):
        """验证 OCR 成功后会清除纯图片页的 OCR 需求标记。"""
        fake_pymupdf = self._fake_pymupdf_module(
            [FakePyMuPDFPage(text="", images=[(12, 0, 640, 480, 8, "DeviceRGB", "", "ImScan", "DCTDecode")])],
            image_extensions={12: "jpeg"},
        )
        with mock.patch.object(document_reader.pdf, "pymupdf", fake_pymupdf), mock.patch.object(document_reader.pdf, "ocr_image_bytes", return_value="OCR recovered text"):
            payload = document_reader.read_document({"id": "pdf-ocr", "filename": "scan.pdf", "mime_type": "application/pdf"}, Path("scan.pdf"))

        assert payload["section_count"] == 1
        assert payload["sections"][0]["text"] == "OCR recovered text"
        assert not payload["content_flags"]["needs_ocr"]
        assert not payload["sections"][0]["needs_ocr"]
        assert payload["sections"][0]["metadata"]["ocr_applied"]

    def test_pdf_failure_detail_mentions_encrypted_pdf(self):
        """验证加密 PDF 失败信息会提示权限保护。"""
        with mock.patch.object(document_reader.pdf, "read_pdf_with_pymupdf", side_effect=lambda path, warnings: (warnings.append("PDF is encrypted or permission-protected; text extraction may be incomplete.") or [])):
            with pytest.raises(Exception) as raised:
                document_reader._read_pdf(Path("locked.pdf"))

        assert getattr(raised.value, "status_code", None) == 422
        assert "encrypted or permission-protected" in getattr(raised.value, "detail", "")
