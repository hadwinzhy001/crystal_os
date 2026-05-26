import sys
import tempfile
import types
from pathlib import Path
from unittest import mock

import pytest

from document_reader_helpers import DocumentReaderTestMixin, document_reader, file_manager_service


class TestDocumentReaderCore(DocumentReaderTestMixin):
    def test_keeps_long_text_in_document_section(self):
        """验证长文本不会被 DocumentSection 截断。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            text_path = Path(temp_dir) / "long.txt"
            text_path.write_text("alpha\n" * 1200, encoding="utf-8")

            payload = document_reader.read_document({"id": "text-source", "filename": "long.txt"}, text_path)

        assert payload["document_type"] == "text"
        assert payload["section_count"] == 1
        assert payload["sections"][0]["kind"] == "document"
        assert payload["sections"][0]["text"].count("alpha") == 1200

    def test_reads_extensionless_text_by_mime_type_with_charset(self):
        """验证带 charset 的 MIME type 可识别无扩展名文本。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            text_path = Path(temp_dir) / "upload"
            text_path.write_text("mime text", encoding="utf-8")

            payload = document_reader.read_document({"id": "mime-text", "filename": "upload", "mime_type": "text/plain; charset=utf-8"}, text_path)

        assert payload["document_type"] == "text"
        assert payload["sections"][0]["text"] == "mime text"

    def test_reading_write_is_atomic_without_temp_artifacts(self):
        """验证 reading 写入是原子写且不会残留临时文件。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            original_workspace_root = document_reader.settings.workspace_root
            document_reader.settings.__dict__["workspace_root"] = temp_dir
            try:
                document_reader.write_reading("atomic-source", {"source_id": "atomic-source", "status": "ready"})
                reading_file = Path(temp_dir) / "sources" / "readings" / "atomic-source.json"
                temp_files = list(reading_file.parent.glob("*.tmp"))
                assert reading_file.exists()
                assert not temp_files
            finally:
                document_reader.settings.__dict__["workspace_root"] = original_workspace_root

    def test_complete_upload_preserves_readable_unicode_filename(self):
        """验证文件上传完成时保留可读的 Unicode 文件名。"""
        row = self._file_row(
            file_id="11111111-1111-1111-1111-111111111111",
            filename="产品 需求 评审.pdf",
            size=12,
            mime_type="application/pdf",
            object_key="uploads/files/2026/05/26/file.pdf",
            url="oss://bucket/uploads/files/2026/05/26/file.pdf",
            uploaded_by="22222222-2222-2222-2222-222222222222",
        )
        with mock.patch.object(file_manager_service, "get_conn", return_value=self._fake_conn(row)):
            source = file_manager_service.complete_file_upload(
                object_key="uploads/source/space-name/file.pdf",
                filename="../产品 需求 评审.pdf",
                size=12,
                mime_type="application/pdf",
                etag=None,
                uploaded_by="tester",
            )

        assert source["filename"] == "产品 需求 评审.pdf"
        assert "analysis_requirement" not in source
        assert "biz_id" not in source
        assert "biz_type" not in source
        assert "reader" not in source

    def test_display_filename_removes_control_chars_and_path_prefixes(self):
        """验证展示文件名会去掉路径前缀和控制字符。"""
        assert file_manager_service._display_filename("folder\\deck\x00 name.pptx") == "deck name.pptx"

    def test_reader_capabilities_report_runtime_dependencies(self):
        """验证 reader capabilities 会报告当前可用运行时依赖。"""
        ocr_capabilities = {
            "available": True,
            "default_provider": "paddleocr",
            "providers": {
                "paddleocr": {"available": True, "running": True, "deployment": "local", "package": "paddleocr"},
            },
        }
        with mock.patch.object(document_reader.core, "module_available", side_effect=lambda name: name in {"pymupdf", "pptx", "openpyxl"}), mock.patch.object(document_reader.core.shutil, "which", side_effect=lambda name: f"/usr/bin/{name}"), mock.patch.object(document_reader.core, "ocr_capabilities", return_value=ocr_capabilities):
            capabilities = document_reader.reader_capabilities()

        assert capabilities["pdf"]["available"]
        assert capabilities["pdf"]["pymupdf"]
        assert not capabilities["pdf"]["pypdf"]
        assert not capabilities["pdf"]["pdftotext"]
        assert not capabilities["pdf"]["builtin_uncompressed_text"]
        assert not capabilities["pdf"]["builtin_flate_text"]
        assert not capabilities["pdf"]["builtin_image_metadata"]
        assert capabilities["pdf"]["ocr"]
        assert capabilities["pdf"]["ocr_engine"] == "paddleocr"
        assert capabilities["pdf"]["ocr_languages"] == []
        assert "PyMuPDF" in capabilities["pdf"]["coverage"]
        assert capabilities["pptx"]["python_pptx"]
        assert capabilities["ppt"]["available"]
        assert capabilities["excel"]["csv"]
        assert capabilities["excel"]["openpyxl"]
        assert not capabilities["excel"]["xlrd"]
        assert ".pptm" in capabilities["supported_extensions"]
        assert ".ppsx" in capabilities["supported_extensions"]
        assert ".xlsx" in capabilities["supported_extensions"]
        assert ".xls" in capabilities["supported_extensions"]
        assert ".csv" in capabilities["supported_extensions"]

    def test_reader_capabilities_report_missing_runtime_dependencies(self):
        """验证缺失依赖时 capabilities 会正确降级。"""
        ocr_capabilities = {
            "available": False,
            "default_provider": None,
            "providers": {
                "paddleocr": {"available": False, "running": False, "deployment": "local", "package": "paddleocr"},
            },
        }
        with mock.patch.object(document_reader.core, "module_available", return_value=False), mock.patch.object(document_reader.core.shutil, "which", return_value=None), mock.patch.object(document_reader.core, "ocr_capabilities", return_value=ocr_capabilities):
            capabilities = document_reader.reader_capabilities()

        assert not capabilities["pdf"]["available"]
        assert not capabilities["pdf"]["pymupdf"]
        assert not capabilities["pdf"]["pypdf"]
        assert not capabilities["pdf"]["pdftotext"]
        assert not capabilities["pdf"]["builtin_uncompressed_text"]
        assert not capabilities["pdf"]["builtin_flate_text"]
        assert not capabilities["pdf"]["builtin_image_metadata"]
        assert capabilities["excel"]["csv"]
        assert not capabilities["excel"]["openpyxl"]
        assert not capabilities["excel"]["xlrd"]
        assert not capabilities["pdf"]["ocr"]
        assert capabilities["pdf"]["ocr_engine"] is None
