import importlib
import importlib.util
import sys
import tempfile
import types
import zipfile
import zlib
from pathlib import Path
from unittest import mock

import pytest


def _install_fastapi_stub_if_needed() -> None:
    try:
        import fastapi  # noqa: F401
    except ImportError:
        fastapi = types.ModuleType("fastapi")

        class HTTPException(Exception):
            def __init__(self, status_code=None, detail=None):
                super().__init__(detail)
                self.status_code = status_code
                self.detail = detail

        fastapi.HTTPException = HTTPException
        fastapi.status = types.SimpleNamespace(
            HTTP_400_BAD_REQUEST=400,
            HTTP_404_NOT_FOUND=404,
            HTTP_415_UNSUPPORTED_MEDIA_TYPE=415,
            HTTP_422_UNPROCESSABLE_ENTITY=422,
            HTTP_502_BAD_GATEWAY=502,
            HTTP_500_INTERNAL_SERVER_ERROR=500,
        )
        sys.modules["fastapi"] = fastapi


_install_fastapi_stub_if_needed()
BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))
common_pkg = types.ModuleType("app.common")
common_pkg.__path__ = [str(BACKEND_ROOT / "app" / "common")]
sys.modules["app.common"] = common_pkg
sys.modules.setdefault("pymupdf", types.ModuleType("pymupdf"))
document_reader = importlib.import_module("app.common.document_reader")
sys.modules["app.common.document_reader"] = document_reader
service_spec = importlib.util.spec_from_file_location("common_service", BACKEND_ROOT / "app" / "common" / "service.py")
common_service = importlib.util.module_from_spec(service_spec)
service_spec.loader.exec_module(common_service)


class TestDocumentReader:
    def test_reads_pptx_text_and_images(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck.pptx"
            self._write_minimal_pptx(pptx_path)

            payload = document_reader.read_document(
                {
                    "id": "source-1",
                    "filename": "deck.pptx",
                    "biz_id": "space-1",
                    "analysis_requirement": "Focus on product requirements.",
                    "mime_type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                },
                pptx_path,
            )

        assert payload["document_type"] == "pptx"
        assert payload["section_count"] == 1
        assert payload["image_count"] == 1
        assert payload["source_metadata"]["biz_id"] == "space-1"
        assert "analysis_requirement" not in payload["source_metadata"]
        assert payload["sections"][0]["images"][0]["target"] == "../media/image1.png"
        assert payload["sections"][0]["images"][0]["content_type"] == "image/png"
        assert payload["sections"][0]["kind"] == "slide"
        assert payload["sections"][0]["image_count"] == 1
        assert "First slide title" in payload["sections"][0]["text"]

    def test_reads_extensionless_pptx_by_mime_type(self):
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
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-notes.pptx"
            self._write_minimal_pptx(pptx_path, notes_text="Presenter-only context")

            payload = document_reader.read_document({"id": "notes-source", "filename": "deck-with-notes.pptx"}, pptx_path)

        assert "Speaker notes:" in payload["sections"][0]["text"]
        assert "Presenter-only context" in payload["sections"][0]["text"]

    def test_reads_pptx_slides_in_presentation_order(self):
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
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "hidden-slide.pptx"
            self._write_minimal_pptx(pptx_path, hidden=True)

            payload = document_reader.read_document({"id": "hidden-source", "filename": "hidden-slide.pptx"}, pptx_path)

        assert payload["sections"][0]["metadata"]["hidden"]
        assert payload["sections"][0]["metadata"]["source_slide_index"] == 1
        assert any("marked hidden" in warning for warning in payload["warnings"])

    def test_reads_pptx_chart_text_into_sections(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-chart.pptx"
            self._write_minimal_pptx(pptx_path, chart_text=["ARR Growth", "Enterprise", "SMB"])

            payload = document_reader.read_document({"id": "chart-source", "filename": "deck-with-chart.pptx"}, pptx_path)

        assert "Charts:" in payload["sections"][0]["text"]
        assert "ARR Growth" in payload["sections"][0]["text"]
        assert "Enterprise" in payload["sections"][0]["text"]
        assert "SMB" in payload["sections"][0]["text"]

    def test_reads_pptx_image_alt_text_into_sections(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-alt-text.pptx"
            self._write_minimal_pptx(pptx_path, image_alt_text="Architecture diagram showing ingestion stages")

            payload = document_reader.read_document({"id": "alt-source", "filename": "deck-with-alt-text.pptx"}, pptx_path)

        assert "Alt text:" in payload["sections"][0]["text"]
        assert "Architecture diagram showing ingestion stages" in payload["sections"][0]["text"]

    def test_reads_pptx_image_only_slide_with_ocr_into_sections(self):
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
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-diagram.pptx"
            self._write_minimal_pptx(pptx_path, diagram_text=["Discover", "Process", "Publish"])

            payload = document_reader.read_document({"id": "diagram-source", "filename": "deck-with-diagram.pptx"}, pptx_path)

        assert "Diagrams:" in payload["sections"][0]["text"]
        assert "Discover" in payload["sections"][0]["text"]
        assert "Process" in payload["sections"][0]["text"]
        assert "Publish" in payload["sections"][0]["text"]

    def test_reads_pptx_comment_text_into_sections(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-with-comments.pptx"
            self._write_minimal_pptx(pptx_path, comment_text=["Check legal phrasing", "Confirm metric source"])

            payload = document_reader.read_document({"id": "comment-source", "filename": "deck-with-comments.pptx"}, pptx_path)

        assert "Comments:" in payload["sections"][0]["text"]
        assert "Check legal phrasing" in payload["sections"][0]["text"]
        assert "Confirm metric source" in payload["sections"][0]["text"]

    def test_pptx_missing_chart_file_keeps_slide_text_with_warning(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-missing-chart.pptx"
            self._write_minimal_pptx(pptx_path, chart_text=["ARR Growth"], omit_chart_file=True)

            sections, warnings = document_reader._read_pptx(pptx_path)

        assert "First slide title" in sections[0].text
        assert any("chart relationship points to a missing file" in warning for warning in warnings)

    def test_pptx_missing_diagram_file_keeps_slide_text_with_warning(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-missing-diagram.pptx"
            self._write_minimal_pptx(pptx_path, diagram_text=["Discover"], omit_diagram_file=True)

            sections, warnings = document_reader._read_pptx(pptx_path)

        assert "First slide title" in sections[0].text
        assert any("diagram relationship points to a missing file" in warning for warning in warnings)

    def test_pptx_missing_comments_file_keeps_slide_text_with_warning(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-missing-comments.pptx"
            self._write_minimal_pptx(pptx_path, comment_text=["Check legal phrasing"], omit_comment_file=True)

            sections, warnings = document_reader._read_pptx(pptx_path)

        assert "First slide title" in sections[0].text
        assert any("comments relationship points to a missing file" in warning for warning in warnings)

    def test_pptx_missing_notes_file_keeps_slide_text_with_warning(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "deck-missing-notes.pptx"
            self._write_minimal_pptx(pptx_path, notes_text="Presenter-only context", omit_notes_file=True)

            sections, warnings = document_reader._read_pptx(pptx_path)

        assert "First slide title" in sections[0].text
        assert any("notes relationship points to a missing file" in warning for warning in warnings)

    def test_corrupt_pptx_returns_clear_422(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "broken.pptx"
            pptx_path.write_text("not a zip", encoding="utf-8")

            with pytest.raises(Exception) as raised:
                document_reader.read_document({"id": "broken", "filename": "broken.pptx"}, pptx_path)

        assert getattr(raised.value, "status_code", None) == 422
        assert "not a valid zip" in getattr(raised.value, "detail", "")

    def test_empty_pptx_returns_clear_422(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            pptx_path = Path(temp_dir) / "empty.pptx"
            with zipfile.ZipFile(pptx_path, "w") as archive:
                archive.writestr("[Content_Types].xml", "")

            with pytest.raises(Exception) as raised:
                document_reader.read_document({"id": "empty", "filename": "empty.pptx"}, pptx_path)

        assert getattr(raised.value, "status_code", None) == 422
        assert "contains no slides" in getattr(raised.value, "detail", "")

    def test_keeps_long_text_in_document_section(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            text_path = Path(temp_dir) / "long.txt"
            text_path.write_text("alpha\n" * 1200, encoding="utf-8")

            payload = document_reader.read_document({"id": "text-source", "filename": "long.txt"}, text_path)

        assert payload["document_type"] == "text"
        assert payload["section_count"] == 1
        assert payload["sections"][0]["kind"] == "document"
        assert payload["sections"][0]["text"].count("alpha") == 1200

    def test_reads_extensionless_text_by_mime_type_with_charset(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            text_path = Path(temp_dir) / "upload"
            text_path.write_text("mime text", encoding="utf-8")

            payload = document_reader.read_document({"id": "mime-text", "filename": "upload", "mime_type": "text/plain; charset=utf-8"}, text_path)

        assert payload["document_type"] == "text"
        assert payload["sections"][0]["text"] == "mime text"

    def test_reads_xlsx_sheets_with_openpyxl(self):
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

    def test_extensionless_pdf_uses_mime_type_dispatch(self):
        with mock.patch.object(document_reader.core, "read_pdf", return_value=([document_reader.DocumentSection(index=1, kind="page", text="PDF text")], [])) as read_pdf:
            payload = document_reader.read_document({"id": "mime-pdf", "filename": "upload", "mime_type": "application/pdf"}, Path("upload"))

        assert payload["document_type"] == "pdf"
        read_pdf.assert_called_once()

    def test_image_only_section_keeps_content_flags(self):
        sections = [document_reader.DocumentSection(index=3, kind="page", text="[Page 3 contains 2 image(s) but no extractable text.]", image_count=2)]
        flags = document_reader.content_flags_for_sections(sections, text_chars=0, image_count=2)

        assert flags["needs_ocr"]
        assert flags["image_only"]
        assert flags["image_only_sections"] == [{"kind": "page", "index": 3, "image_count": 2}]

    def test_content_flags_mark_image_only_documents_for_ocr(self):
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
        with tempfile.TemporaryDirectory() as temp_dir:
            text_path = Path(temp_dir) / "scan.txt"
            text_path.write_text("[Page 1 contains 1 image(s) but no extractable text.]", encoding="utf-8")
            payload = document_reader.read_document({"id": "scan", "filename": "scan.txt"}, text_path)

        assert not payload["sections"][0]["has_text"]

    def test_reading_write_is_atomic_without_temp_artifacts(self):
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

    def test_legacy_ppt_uses_libreoffice_conversion(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            ppt_path = Path(temp_dir) / "legacy.ppt"
            ppt_path.write_bytes(b"fake-ppt")

            def fake_run(command, **kwargs):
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
        with tempfile.TemporaryDirectory() as temp_dir:
            pps_path = Path(temp_dir) / "legacy.pps"
            pps_path.write_bytes(b"fake-pps")

            def fake_run(command, **kwargs):
                outdir = Path(command[command.index("--outdir") + 1])
                converted = outdir / "legacy.pptx"
                self._write_minimal_pptx(converted)
                return types.SimpleNamespace(returncode=0, stderr="")

            with mock.patch.object(document_reader.shutil, "which", return_value="/usr/bin/libreoffice"), mock.patch.object(document_reader.subprocess, "run", side_effect=fake_run):
                payload = document_reader.read_document({"id": "legacy-pps", "filename": "legacy.pps"}, pps_path)

        assert payload["document_type"] == "ppt"
        assert "First slide title" in payload["sections"][0]["text"]

    def test_service_reads_local_source(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            workspace = Path(temp_dir)
            source_dir = workspace / "sources"
            source_dir.mkdir(parents=True)
            source_path = source_dir / "notes.txt"
            source_path.write_text("Document line one\nDocument line two", encoding="utf-8")
            registry = [
                {
                    "id": "local-source",
                    "filename": "notes.txt",
                    "relative_path": "sources/notes.txt",
                    "size": source_path.stat().st_size,
                    "mime_type": "text/plain",
                    "biz_type": "source",
                    "biz_id": "space-local",
                    "analysis_requirement": "Keep all lines.",
                    "uploaded_by": "tester",
                    "deleted": False,
                    "reader": {"supported": True, "status": "pending"},
                }
            ]
            (source_dir / "registry.json").write_text(__import__("json").dumps(registry), encoding="utf-8")

            original_service_root = common_service.settings.workspace_root
            original_reader_root = document_reader.settings.workspace_root
            common_service.settings.__dict__["workspace_root"] = temp_dir
            document_reader.settings.__dict__["workspace_root"] = temp_dir
            try:
                reading = common_service.read_source_document("local-source", refresh=True)
                registry_after = __import__("json").loads((source_dir / "registry.json").read_text(encoding="utf-8"))
            finally:
                common_service.settings.__dict__["workspace_root"] = original_service_root
                document_reader.settings.__dict__["workspace_root"] = original_reader_root

        assert reading["section_count"] == 1
        assert "Document line one" in reading["sections"][0]["text"]
        assert registry_after[0]["reader"]["status"] == "ready"

    def test_service_reads_local_pptx_with_images_notes(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            workspace = Path(temp_dir)
            source_dir = workspace / "sources"
            source_dir.mkdir(parents=True)
            source_path = source_dir / "产品评审.pptx"
            self._write_minimal_pptx(source_path, notes_text="Speaker note for roadmap risks")
            registry = [
                {
                    "id": "pptx-local-source",
                    "filename": "产品评审.pptx",
                    "relative_path": "sources/产品评审.pptx",
                    "size": source_path.stat().st_size,
                    "mime_type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                    "biz_type": "source",
                    "biz_id": "space-pptx",
                    "analysis_requirement": "Extract slide and speaker note facts.",
                    "uploaded_by": "tester",
                    "deleted": False,
                    "reader": {"supported": True, "status": "pending"},
                }
            ]
            (source_dir / "registry.json").write_text(__import__("json").dumps(registry, ensure_ascii=False), encoding="utf-8")

            original_service_root = common_service.settings.workspace_root
            original_reader_root = document_reader.settings.workspace_root
            common_service.settings.__dict__["workspace_root"] = temp_dir
            document_reader.settings.__dict__["workspace_root"] = temp_dir
            try:
                reading = common_service.read_source_document("pptx-local-source", refresh=True)
                registry_after = __import__("json").loads((source_dir / "registry.json").read_text(encoding="utf-8"))
            finally:
                common_service.settings.__dict__["workspace_root"] = original_service_root
                document_reader.settings.__dict__["workspace_root"] = original_reader_root

        assert reading["document_type"] == "pptx"
        assert reading["filename"] == "产品评审.pptx"
        assert reading["image_count"] == 1
        assert reading["sections"][0]["image_count"] == 1
        assert "Speaker note for roadmap risks" in reading["sections"][0]["text"]
        assert registry_after[0]["reader"]["status"] == "ready"

    def test_complete_upload_preserves_readable_unicode_filename(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            original_service_root = common_service.settings.workspace_root
            common_service.settings.__dict__["workspace_root"] = temp_dir
            try:
                source = common_service.complete_oss_upload(
                    object_key="uploads/source/space-name/file.pdf",
                    filename="../产品 需求 评审.pdf",
                    size=12,
                    mime_type="application/pdf",
                    biz_type="source",
                    biz_id="space-name",
                    analysis_requirement="Keep the original title.",
                    etag=None,
                    uploaded_by="tester",
                )
            finally:
                common_service.settings.__dict__["workspace_root"] = original_service_root

        assert source["filename"] == "产品 需求 评审.pdf"
        assert source["analysis_requirement"] == "Keep the original title."
        assert source["reader"]["supported"]

    def test_display_filename_removes_control_chars_and_path_prefixes(self):
        assert common_service._display_filename("folder\\deck\x00 name.pptx") == "deck name.pptx"

    def test_cached_reading_syncs_registry_reader_state(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            workspace = Path(temp_dir)
            source_dir = workspace / "sources"
            reading_dir = source_dir / "readings"
            reading_dir.mkdir(parents=True)
            registry = [
                {
                    "id": "cached-source",
                    "filename": "cached.txt",
                    "relative_path": "sources/cached.txt",
                    "size": 12,
                    "mime_type": "text/plain",
                    "biz_type": "source",
                    "biz_id": "space-cached",
                    "deleted": False,
                    "reader": {"supported": True, "status": "pending"},
                }
            ]
            (source_dir / "registry.json").write_text(__import__("json").dumps(registry), encoding="utf-8")
            reading = {
                "source_id": "cached-source",
                "filename": "cached.txt",
                "status": "ready",
                "section_count": 1,
                "text_chars": 12,
                "image_count": 0,
            }
            (reading_dir / "cached-source.json").write_text(__import__("json").dumps(reading), encoding="utf-8")

            original_service_root = common_service.settings.workspace_root
            original_reader_root = document_reader.settings.workspace_root
            common_service.settings.__dict__["workspace_root"] = temp_dir
            document_reader.settings.__dict__["workspace_root"] = temp_dir
            try:
                common_service.get_source_reading("cached-source")
                synced = __import__("json").loads((source_dir / "registry.json").read_text(encoding="utf-8"))[0]["reader"]
            finally:
                common_service.settings.__dict__["workspace_root"] = original_service_root
                document_reader.settings.__dict__["workspace_root"] = original_reader_root

        assert synced["status"] == "ready"
        assert synced["artifact_path"] == "sources/readings/cached-source.json"
        assert synced["section_count"] == 1

    def test_reader_capabilities_report_runtime_dependencies(self):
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

    def test_pdf_reader_uses_pymupdf_for_text_and_image_metadata(self):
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
        with mock.patch.object(document_reader.pdf, "read_pdf_with_pymupdf", side_effect=lambda path, warnings: (warnings.append("PDF is encrypted or permission-protected; text extraction may be incomplete.") or [])):
            with pytest.raises(Exception) as raised:
                document_reader._read_pdf(Path("locked.pdf"))

        assert getattr(raised.value, "status_code", None) == 422
        assert "encrypted or permission-protected" in getattr(raised.value, "detail", "")

    def _fake_pymupdf_module(self, pages, image_extensions: dict[int, str] | None = None, needs_pass: bool = False):
        image_extensions = image_extensions or {}

        class FakePyMuPDFDocument:
            page_count = len(pages)

            def load_page(self, index):
                return pages[index]

            def extract_image(self, xref):
                return {"ext": image_extensions.get(xref)}

            def close(self):
                return None

        FakePyMuPDFDocument.is_encrypted = needs_pass
        FakePyMuPDFDocument.needs_pass = needs_pass
        fake_pymupdf = types.ModuleType("pymupdf")
        fake_pymupdf.open = lambda path: FakePyMuPDFDocument()
        return fake_pymupdf

    def _fake_xlrd_module(self):
        class FakeSheet:
            name = "Legacy"
            nrows = 2
            ncols = 2

            def cell_value(self, row_index, col_index):
                return [["Name", "Score"], ["Beta", 20.0]][row_index][col_index]

        class FakeWorkbook:
            def sheet_names(self):
                return ["Legacy"]

            def sheet_by_name(self, sheet_name):
                return FakeSheet()

            def release_resources(self):
                return None

        fake_xlrd = types.ModuleType("xlrd")
        fake_xlrd.open_workbook = lambda path, on_demand=True: FakeWorkbook()
        return fake_xlrd

    def _write_minimal_pptx(self, path: Path, notes_text: str = "", omit_notes_file: bool = False, chart_text: list[str] | None = None, omit_chart_file: bool = False, image_alt_text: str = "", diagram_text: list[str] | None = None, omit_diagram_file: bool = False, comment_text: list[str] | None = None, omit_comment_file: bool = False, hidden: bool = False) -> None:
        image_alt_attribute = f' descr="{image_alt_text}"' if image_alt_text else ""
        hidden_attribute = ' show="0"' if hidden else ""
        slide_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"{hidden_attribute}>
  <p:cSld>
    <p:spTree>
      <p:sp>
        <p:txBody>
          <a:p><a:r><a:t>First slide title</a:t></a:r></a:p>
          <a:p><a:r><a:t>Body content</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
      <p:pic>
        <p:nvPicPr>
          <p:cNvPr id="4" name="Picture 1"{image_alt_attribute}/>
        </p:nvPicPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>"""
        notes_relationship = ""
        if notes_text:
            notes_relationship = """
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/>"""
        chart_relationship = ""
        if chart_text:
            chart_relationship = """
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>"""
        diagram_relationship = ""
        if diagram_text:
            diagram_relationship = """
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/diagramData" Target="../diagrams/data1.xml"/>"""
        comment_relationship = ""
        if comment_text:
            comment_relationship = """
  <Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="../comments/comment1.xml"/>"""
        rels_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>{notes_relationship}{chart_relationship}{diagram_relationship}{comment_relationship}
</Relationships>"""
        with zipfile.ZipFile(path, "w") as archive:
            archive.writestr("ppt/slides/slide1.xml", slide_xml)
            archive.writestr("ppt/slides/_rels/slide1.xml.rels", rels_xml)
            if notes_text and not omit_notes_file:
                notes_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:sp>
        <p:txBody>
          <a:p><a:r><a:t>{notes_text}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:notes>"""
                archive.writestr("ppt/notesSlides/notesSlide1.xml", notes_xml)
            if chart_text and not omit_chart_file:
                chart_points = "\n".join(f'<c:pt idx="{index}"><c:v>{value}</c:v></c:pt>' for index, value in enumerate(chart_text))
                chart_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <c:chart>
    <c:title><c:tx><c:rich><a:p><a:r><a:t>{chart_text[0]}</a:t></a:r></a:p></c:rich></c:tx></c:title>
    <c:plotArea>
      <c:barChart>
        <c:ser>
          <c:cat><c:strCache>{chart_points}</c:strCache></c:cat>
        </c:ser>
      </c:barChart>
    </c:plotArea>
  </c:chart>
</c:chartSpace>"""
                archive.writestr("ppt/charts/chart1.xml", chart_xml)
            if diagram_text and not omit_diagram_file:
                diagram_points = "\n".join(f"<dgm:pt modelId=\"{index}\"><dgm:t><a:p><a:r><a:t>{value}</a:t></a:r></a:p></dgm:t></dgm:pt>" for index, value in enumerate(diagram_text))
                diagram_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<dgm:dataModel xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <dgm:ptLst>
    {diagram_points}
  </dgm:ptLst>
</dgm:dataModel>"""
                archive.writestr("ppt/diagrams/data1.xml", diagram_xml)
            if comment_text and not omit_comment_file:
                comments = "\n".join(f'<p:cm authorId="0" dt="2026-01-01T00:00:00Z" idx="{index}"><p:text>{value}</p:text></p:cm>' for index, value in enumerate(comment_text))
                comments_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:cmLst xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  {comments}
</p:cmLst>"""
                archive.writestr("ppt/comments/comment1.xml", comments_xml)

    def _write_image_only_pptx(self, path: Path) -> None:
        slide_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:pic>
        <p:nvPicPr>
          <p:cNvPr id="4" name="Picture 1"/>
        </p:nvPicPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>"""
        rels_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
</Relationships>"""
        with zipfile.ZipFile(path, "w") as archive:
            archive.writestr("ppt/slides/slide1.xml", slide_xml)
            archive.writestr("ppt/slides/_rels/slide1.xml.rels", rels_xml)
            archive.writestr("ppt/media/image1.png", b"fake image bytes")

    def _write_minimal_uncompressed_pdf(self, path: Path, text: str | list[str]) -> None:
        page_texts = [text] if isinstance(text, str) else text
        page_object_numbers = []
        objects = [
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
            "",
            "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        ]
        next_object_number = 5
        for page_index, page_text in enumerate(page_texts, start=1):
            page_object_number = next_object_number
            content_object_number = next_object_number + 1
            next_object_number += 2
            page_object_numbers.append(page_object_number)
            escaped_text = page_text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            content_stream = f"BT /F1 18 Tf 72 720 Td ({escaped_text}) Tj ET"
            objects.append(f"{page_object_number} 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents {content_object_number} 0 R >> endobj\n")
            objects.append(f"{content_object_number} 0 obj << /Length {len(content_stream.encode('latin-1'))} >> stream\n{content_stream}\nendstream endobj\n")
        kids = " ".join(f"{page_object_number} 0 R" for page_object_number in page_object_numbers)
        objects[1] = f"2 0 obj << /Type /Pages /Kids [{kids}] /Count {len(page_object_numbers)} >> endobj\n"
        pdf = "%PDF-1.4\n" + "".join(objects) + "%%EOF\n"
        path.write_bytes(pdf.encode("latin-1"))

    def _write_minimal_pdf_with_content_stream(self, path: Path, content_stream: str) -> None:
        objects = [
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
            "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
            "3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj\n",
            "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
            f"5 0 obj << /Length {len(content_stream.encode('latin-1'))} >> stream\n{content_stream}\nendstream endobj\n",
        ]
        pdf = "%PDF-1.4\n" + "".join(objects) + "%%EOF\n"
        path.write_bytes(pdf.encode("latin-1"))

    def _write_minimal_uncompressed_pdf_with_out_of_order_page_objects(self, path: Path) -> None:
        first_stream = "BT /F1 18 Tf 72 720 Td (First by page tree) Tj ET"
        second_stream = "BT /F1 18 Tf 72 720 Td (Second by page tree) Tj ET"
        objects = [
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
            "2 0 obj << /Type /Pages /Kids [5 0 R 3 0 R] /Count 2 >> endobj\n",
            "3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 7 0 R >> endobj\n",
            "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
            "5 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 6 0 R >> endobj\n",
            f"6 0 obj << /Length {len(first_stream.encode('latin-1'))} >> stream\n{first_stream}\nendstream endobj\n",
            f"7 0 obj << /Length {len(second_stream.encode('latin-1'))} >> stream\n{second_stream}\nendstream endobj\n",
        ]
        pdf = "%PDF-1.4\n" + "".join(objects) + "%%EOF\n"
        path.write_bytes(pdf.encode("latin-1"))

    def _write_minimal_flate_pdf(self, path: Path, text: str) -> None:
        escaped_text = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        content_stream = f"BT /F1 18 Tf 72 720 Td ({escaped_text}) Tj ET"
        compressed_stream = zlib.compress(content_stream.encode("latin-1"))
        objects = [
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
            "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
            "3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj\n",
            "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
            f"5 0 obj << /Length {len(compressed_stream)} /Filter /FlateDecode >> stream\n{compressed_stream.decode('latin-1')}\nendstream endobj\n",
        ]
        pdf = "%PDF-1.4\n" + "".join(objects) + "%%EOF\n"
        path.write_bytes(pdf.encode("latin-1"))

    def _write_minimal_hex_pdf(self, path: Path, text: str) -> None:
        encoded_hex = ("feff".encode("ascii") + text.encode("utf-16-be").hex().encode("ascii")).decode("ascii")
        content_stream = f"BT /F1 18 Tf 72 720 Td <{encoded_hex}> Tj ET"
        objects = [
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
            "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
            "3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj\n",
            "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
            f"5 0 obj << /Length {len(content_stream.encode('latin-1'))} >> stream\n{content_stream}\nendstream endobj\n",
        ]
        pdf = "%PDF-1.4\n" + "".join(objects) + "%%EOF\n"
        path.write_bytes(pdf.encode("latin-1"))

    def _write_minimal_image_only_pdf(self, path: Path) -> None:
        image_bytes = b"\xff\xd8\xff\xd9"
        objects = [
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
            "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
            "3 0 obj << /Type /Page /Parent 2 0 R /Resources << /XObject << /Im1 4 0 R >> >> /MediaBox [0 0 612 792] >> endobj\n",
            f"4 0 obj << /Type /XObject /Subtype /Image /Width 640 /Height 480 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {len(image_bytes)} >> stream\n{image_bytes.decode('latin-1')}\nendstream endobj\n",
        ]
        pdf = "%PDF-1.4\n" + "".join(objects) + "%%EOF\n"
        path.write_bytes(pdf.encode("latin-1"))

    def _write_minimal_uncompressed_pdf_with_contents_array(self, path: Path, text_parts: list[str]) -> None:
        content_refs = []
        objects = [
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
            "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
            "",
            "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        ]
        next_object_number = 5
        for text_part in text_parts:
            content_object_number = next_object_number
            next_object_number += 1
            content_refs.append(f"{content_object_number} 0 R")
            escaped_text = text_part.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            content_stream = f"BT /F1 18 Tf 72 720 Td ({escaped_text}) Tj ET"
            objects.append(f"{content_object_number} 0 obj << /Length {len(content_stream.encode('latin-1'))} >> stream\n{content_stream}\nendstream endobj\n")
        objects[2] = f"3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents [{' '.join(content_refs)}] >> endobj\n"
        pdf = "%PDF-1.4\n" + "".join(objects) + "%%EOF\n"
        path.write_bytes(pdf.encode("latin-1"))

    def _write_ordered_two_slide_pptx(self, path: Path) -> None:
        first_slide = self._slide_xml("First in file name")
        second_slide = self._slide_xml("Second in file name")
        presentation_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldIdLst>
    <p:sldId id="256" r:id="rId2"/>
    <p:sldId id="257" r:id="rId1"/>
  </p:sldIdLst>
</p:presentation>"""
        presentation_rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
</Relationships>"""
        with zipfile.ZipFile(path, "w") as archive:
            archive.writestr("ppt/presentation.xml", presentation_xml)
            archive.writestr("ppt/_rels/presentation.xml.rels", presentation_rels)
            archive.writestr("ppt/slides/slide1.xml", first_slide)
            archive.writestr("ppt/slides/slide2.xml", second_slide)

    def _slide_xml(self, text: str) -> str:
        return f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:sp>
        <p:txBody>
          <a:p><a:r><a:t>{text}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>"""

class FakePdfRef:
    def __init__(self, target):
        self.target = target

    def get_object(self):
        return self.target


class FakePdfObject(dict):
    pass


class FakePyMuPDFPage:
    def __init__(self, text: str, images: list[tuple] | None = None):
        self._text = text
        self._images = images or []

    def get_text(self, kind, **kwargs):
        self.assert_kind = kind
        return self._text

    def get_images(self, full=True):
        return self._images

    def get_pixmap(self, **kwargs):
        return FakePixmap()


class FakePixmap:
    def tobytes(self, output_format):
        return b"fake-image"
