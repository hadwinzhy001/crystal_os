import sys
import tempfile
import types
from pathlib import Path
from unittest import mock

import pytest

from document_reader_helpers import DocumentReaderTestMixin, document_reader, file_manager_service


class TestDocumentReaderExcel(DocumentReaderTestMixin):
    def test_reads_xlsx_sheets_with_openpyxl(self):
        """验证 XLSX 读取会使用 openpyxl 提取工作表内容。"""
        from openpyxl import Workbook

        with tempfile.TemporaryDirectory() as temp_dir:
            xlsx_path = Path(temp_dir) / "report.xlsx"
            workbook = Workbook()
            worksheet = workbook.active
            worksheet.title = "Pipeline"
            worksheet.append(["Metric", "Value"])
            worksheet.append(["ARR", 1200])
            workbook.create_sheet("Empty")
            workbook.save(xlsx_path)

            payload = document_reader.read_document({"id": "xlsx-source", "filename": "report.xlsx"}, xlsx_path)

        assert payload["document_type"] == "excel"
        assert payload["section_count"] == 1
        assert payload["sections"][0]["kind"] == "sheet"
        assert payload["sections"][0]["metadata"]["sheet_name"] == "Pipeline"
        assert "Metric\tValue" in payload["sections"][0]["text"]
        assert "ARR\t1200" in payload["sections"][0]["text"]

    def test_reads_csv_as_excel_by_mime_type(self):
        """验证 CSV 可按表格 reader 读取。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            csv_path = Path(temp_dir) / "upload"
            csv_path.write_text("name,score\nalpha,10\n", encoding="utf-8")

            payload = document_reader.read_document({"id": "csv-source", "filename": "upload", "mime_type": "text/csv"}, csv_path)

        assert payload["document_type"] == "excel"
        assert payload["sections"][0]["kind"] == "sheet"
        assert payload["sections"][0]["metadata"]["sheet_name"] == "upload"
        assert "name\tscore" in payload["sections"][0]["text"]
        assert "alpha\t10" in payload["sections"][0]["text"]

    def test_reads_xls_with_xlrd(self):
        """验证 XLS 读取会使用 xlrd 提取工作表内容。"""
        fake_xlrd = self._fake_xlrd_module()
        original_xlrd = sys.modules.get("xlrd")
        sys.modules["xlrd"] = fake_xlrd
        try:
            payload = document_reader.read_document({"id": "xls-source", "filename": "legacy.xls"}, Path("legacy.xls"))
        finally:
            if original_xlrd is None:
                sys.modules.pop("xlrd", None)
            else:
                sys.modules["xlrd"] = original_xlrd

        assert payload["document_type"] == "excel"
        assert payload["sections"][0]["metadata"]["sheet_name"] == "Legacy"
        assert "Name\tScore" in payload["sections"][0]["text"]
        assert "Beta\t20" in payload["sections"][0]["text"]
