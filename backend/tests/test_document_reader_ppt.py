import sys
import tempfile
import types
import zipfile
from pathlib import Path
from unittest import mock

import pytest

from document_reader_helpers import DocumentReaderTestMixin, document_reader, file_manager_service


class TestDocumentReaderPpt(DocumentReaderTestMixin):
    def test_reads_pptx_text_and_images(self):
        """验证 PPTX 读取能提取文本和图片元数据。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck.pptx"
            self._write_minimal_pptx(pptx_path)

            payload = document_reader.read_document(
                {
                    "id": "source-1",
                    "filename": "deck.pptx",
                    "space_id": "space-1",
                    "analysis_requirement": "Focus on product requirements.",
                    "mime_type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                },
                pptx_path,
            )

        assert payload["document_type"] == "pptx"
        assert payload["section_count"] == 1
        assert payload["image_count"] == 1
        assert payload["source_metadata"]["space_id"] == "space-1"
        assert "analysis_requirement" not in payload["source_metadata"]
        assert payload["sections"][0]["images"][0]["target"] == "../media/image1.png"
        assert payload["sections"][0]["images"][0]["content_type"] == "image/png"
        assert payload["sections"][0]["kind"] == "slide"
        assert payload["sections"][0]["image_count"] == 1
        assert "First slide title" in payload["sections"][0]["text"]

    def test_reads_extensionless_pptx_by_mime_type(self):
        """验证无扩展名文件可通过 MIME type 识别为 PPTX。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "upload"
            self._write_minimal_pptx(pptx_path)

            payload = document_reader.read_document(
                {
                    "id": "source-mime-pptx",
                    "filename": "upload",
                    "mime_type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                },
                pptx_path,
            )

        assert payload["document_type"] == "pptx"
        assert "First slide title" in payload["sections"][0]["text"]

    @pytest.mark.parametrize(
        ("filename", "mime_type"),
        [
            ("deck.pptm", ""),
            ("deck.ppsx", ""),
            ("deck.potx", ""),
            ("upload", "application/vnd.ms-powerpoint.presentation.macroEnabled.12"),
            ("upload", "application/vnd.openxmlformats-officedocument.presentationml.slideshow"),
        ],
    )
    def test_reads_ooxml_powerpoint_variants_with_pptx_reader(self, filename, mime_type):
        """验证常见 OOXML PowerPoint 后缀会走 PPTX reader。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "upload"
            self._write_minimal_pptx(pptx_path)

            payload = document_reader.read_document(
                {"id": "variant-source", "filename": filename, "mime_type": mime_type},
                pptx_path,
            )

        assert payload["document_type"] == "pptx"
        assert "First slide title" in payload["sections"][0]["text"]

    def test_reads_pptx_speaker_notes_into_sections(self):
        """验证 PPTX 演讲者备注会进入独立 section。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-notes.pptx"
            self._write_minimal_pptx(pptx_path, notes_text="Presenter-only context")

            payload = document_reader.read_document({"id": "notes-source", "filename": "deck-with-notes.pptx"}, pptx_path)

        assert "Speaker notes:" in payload["sections"][0]["text"]
        assert "Presenter-only context" in payload["sections"][0]["text"]

    def test_reads_pptx_slides_in_presentation_order(self):
        """验证 PPTX slide 按演示顺序读取。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "ordered.pptx"
            self._write_ordered_two_slide_pptx(pptx_path)

            payload = document_reader.read_document({"id": "ordered-source", "filename": "ordered.pptx"}, pptx_path)

        assert payload["section_count"] == 2
        assert "Second in file name" in payload["sections"][0]["text"]
        assert "First in file name" in payload["sections"][1]["text"]
        assert payload["sections"][0]["index"] == 1
        assert payload["sections"][1]["index"] == 2

    def test_marks_hidden_pptx_slides_in_sections(self):
        """验证隐藏 slide 会在 section metadata 中标记。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "hidden-slide.pptx"
            self._write_minimal_pptx(pptx_path, hidden=True)

            payload = document_reader.read_document({"id": "hidden-source", "filename": "hidden-slide.pptx"}, pptx_path)

        assert payload["sections"][0]["metadata"]["hidden"]
        assert payload["sections"][0]["metadata"]["source_slide_index"] == 1
        assert any("marked hidden" in warning for warning in payload["warnings"])

    def test_reads_pptx_chart_text_into_sections(self):
        """验证 PPTX 图表文本会被提取到 section。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-chart.pptx"
            self._write_minimal_pptx(pptx_path, chart_text=["ARR Growth", "Enterprise", "SMB"])

            payload = document_reader.read_document({"id": "chart-source", "filename": "deck-with-chart.pptx"}, pptx_path)

        assert "Charts:" in payload["sections"][0]["text"]
        assert "ARR Growth" in payload["sections"][0]["text"]
        assert "Enterprise" in payload["sections"][0]["text"]
        assert "SMB" in payload["sections"][0]["text"]

    def test_reads_pptx_image_alt_text_into_sections(self):
        """验证 PPTX 图片替代文本会被提取。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-alt-text.pptx"
            self._write_minimal_pptx(pptx_path, image_alt_text="Architecture diagram showing ingestion stages")

            payload = document_reader.read_document({"id": "alt-source", "filename": "deck-with-alt-text.pptx"}, pptx_path)

        assert "Alt text:" in payload["sections"][0]["text"]
        assert "Architecture diagram showing ingestion stages" in payload["sections"][0]["text"]

    def test_reads_pptx_image_only_slide_with_ocr_into_sections(self):
        """验证图片型 PPTX slide 可通过 OCR 补文本。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "image-only.pptx"
            self._write_image_only_pptx(pptx_path)

            with mock.patch.object(document_reader.ppt, "ocr_image_bytes", return_value="OCR text from slide image"):
                payload = document_reader.read_document({"id": "pptx-ocr", "filename": "image-only.pptx"}, pptx_path)

        assert payload["document_type"] == "pptx"
        assert payload["image_count"] == 1
        assert payload["sections"][0]["text"] == "OCR text from slide image"
        assert not payload["content_flags"]["needs_ocr"]
        assert not payload["sections"][0]["needs_ocr"]
        assert payload["sections"][0]["metadata"]["ocr_applied"]

    def test_reads_pptx_diagram_text_into_sections(self):
        """验证 PPTX diagram 文本会被提取。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-diagram.pptx"
            self._write_minimal_pptx(pptx_path, diagram_text=["Discover", "Process", "Publish"])

            payload = document_reader.read_document({"id": "diagram-source", "filename": "deck-with-diagram.pptx"}, pptx_path)

        assert "Diagrams:" in payload["sections"][0]["text"]
        assert "Discover" in payload["sections"][0]["text"]
        assert "Process" in payload["sections"][0]["text"]
        assert "Publish" in payload["sections"][0]["text"]

    def test_reads_pptx_comment_text_into_sections(self):
        """验证 PPTX 评论文本会被提取。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-comments.pptx"
            self._write_minimal_pptx(pptx_path, comment_text=["Check legal phrasing", "Confirm metric source"])

            payload = document_reader.read_document({"id": "comment-source", "filename": "deck-with-comments.pptx"}, pptx_path)

        assert "Comments:" in payload["sections"][0]["text"]
        assert "Check legal phrasing" in payload["sections"][0]["text"]
        assert "Confirm metric source" in payload["sections"][0]["text"]

    def test_pptx_missing_chart_file_keeps_slide_text_with_warning(self):
        """验证缺失 chart 文件时保留 slide 文本并给出 warning。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-missing-chart.pptx"
            self._write_minimal_pptx(pptx_path, chart_text=["ARR Growth"], omit_chart_file=True)

            sections, warnings = document_reader._read_pptx(pptx_path)

        assert "First slide title" in sections[0].text
        assert any("chart relationship points to a missing file" in warning for warning in warnings)

    def test_pptx_missing_diagram_file_keeps_slide_text_with_warning(self):
        """验证缺失 diagram 文件时保留 slide 文本并给出 warning。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-missing-diagram.pptx"
            self._write_minimal_pptx(pptx_path, diagram_text=["Discover"], omit_diagram_file=True)

            sections, warnings = document_reader._read_pptx(pptx_path)

        assert "First slide title" in sections[0].text
        assert any("diagram relationship points to a missing file" in warning for warning in warnings)

    def test_pptx_missing_comments_file_keeps_slide_text_with_warning(self):
        """验证缺失 comments 文件时保留 slide 文本并给出 warning。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-missing-comments.pptx"
            self._write_minimal_pptx(pptx_path, comment_text=["Check legal phrasing"], omit_comment_file=True)

            sections, warnings = document_reader._read_pptx(pptx_path)

        assert "First slide title" in sections[0].text
        assert any("comments relationship points to a missing file" in warning for warning in warnings)

    def test_pptx_missing_notes_file_keeps_slide_text_with_warning(self):
        """验证缺失 notes 文件时保留 slide 文本并给出 warning。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-missing-notes.pptx"
            self._write_minimal_pptx(pptx_path, notes_text="Presenter-only context", omit_notes_file=True)

            sections, warnings = document_reader._read_pptx(pptx_path)

        assert "First slide title" in sections[0].text
        assert any("notes relationship points to a missing file" in warning for warning in warnings)

    def test_corrupt_pptx_returns_clear_422(self):
        """验证损坏 PPTX 会返回清晰的 422 错误。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "broken.pptx"
            pptx_path.write_text("not a zip", encoding="utf-8")

            with pytest.raises(Exception) as raised:
                document_reader.read_document({"id": "broken", "filename": "broken.pptx"}, pptx_path)

        assert getattr(raised.value, "status_code", None) == 422
        assert "not a valid zip" in getattr(raised.value, "detail", "")

    def test_empty_pptx_returns_clear_422(self):
        """验证空 PPTX 会返回清晰的 422 错误。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "empty.pptx"
            with zipfile.ZipFile(pptx_path, "w") as archive:
                archive.writestr("[Content_Types].xml", "")

            with pytest.raises(Exception) as raised:
                document_reader.read_document({"id": "empty", "filename": "empty.pptx"}, pptx_path)

        assert getattr(raised.value, "status_code", None) == 422
        assert "contains no slides" in getattr(raised.value, "detail", "")

    def test_legacy_ppt_uses_libreoffice_conversion(self):
        """验证旧版 PPT 会通过 LibreOffice 转换后读取。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            ppt_path = Path(temp_dir) / "legacy.ppt"
            ppt_path.write_bytes(b"fake-ppt")

            def fake_run(command, **kwargs):
                """模拟 LibreOffice 转换命令并写出目标 PPTX。"""
                outdir = Path(command[command.index("--outdir") + 1])
                converted = outdir / "legacy.pptx"
                self._write_minimal_pptx(converted)
                return types.SimpleNamespace(returncode=0, stderr="")

            with mock.patch.object(document_reader.shutil, "which", return_value="/usr/bin/libreoffice"), mock.patch.object(document_reader.subprocess, "run", side_effect=fake_run):
                sections, warnings = document_reader._read_ppt(ppt_path)

        assert len(sections) == 1
        assert "First slide title" in sections[0].text
        assert "converted with LibreOffice" in warnings[-1]

    def test_legacy_powerpoint_variants_use_libreoffice_conversion(self):
        """验证旧版 PowerPoint 变体会使用 LibreOffice 转换。"""
        with tempfile.TemporaryDirectory() as temp_dir:
            pps_path = Path(temp_dir) / "legacy.pps"
            pps_path.write_bytes(b"fake-pps")

            def fake_run(command, **kwargs):
                """模拟 LibreOffice 转换命令并写出目标 PPTX。"""
                outdir = Path(command[command.index("--outdir") + 1])
                converted = outdir / "legacy.pptx"
                self._write_minimal_pptx(converted)
                return types.SimpleNamespace(returncode=0, stderr="")

            with mock.patch.object(document_reader.shutil, "which", return_value="/usr/bin/libreoffice"), mock.patch.object(document_reader.subprocess, "run", side_effect=fake_run):
                payload = document_reader.read_document({"id": "legacy-pps", "filename": "legacy.pps"}, pps_path)

        assert payload["document_type"] == "ppt"
        assert "First slide title" in payload["sections"][0]["text"]
