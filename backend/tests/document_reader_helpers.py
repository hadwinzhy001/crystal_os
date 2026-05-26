import sys
import types
import zipfile
import zlib
from datetime import UTC, datetime
from pathlib import Path

from conftest import BACKEND_ROOT, ensure_test_stubs

ensure_test_stubs()

import importlib
import importlib.util

common_pkg = types.ModuleType("app.common")
common_pkg.__path__ = [str(BACKEND_ROOT / "app" / "common")]
sys.modules["app.common"] = common_pkg
sys.modules.setdefault("pymupdf", types.ModuleType("pymupdf"))

document_reader = importlib.import_module("app.common.document_reader")
sys.modules["app.common.document_reader"] = document_reader
file_manager_service_spec = importlib.util.spec_from_file_location("file_manager_service", BACKEND_ROOT / "app" / "common" / "file_manager" / "service.py")
file_manager_service = importlib.util.module_from_spec(file_manager_service_spec)
file_manager_service_spec.loader.exec_module(file_manager_service)


class DocumentReaderTestMixin:
    def _file_row(
        self,
        *,
        file_id: str,
        filename: str,
        size: int,
        mime_type: str,
        object_key: str,
        url: str,
        uploaded_by: str,
    ):
        """构造 file_manager 服务测试用的数据库行。"""
        now = datetime.now(UTC)
        return (
            file_id,
            filename,
            size,
            mime_type,
            "oss",
            "bucket",
            object_key,
            url,
            None,
            uploaded_by,
            "completed",
            False,
            None,
            now,
            now,
        )

    def _fake_conn(self, row):
        """构造 file_manager 服务测试用的数据库连接替身。"""
        class FakeCursor:
            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

            def execute(self, *args, **kwargs):
                return None

            def fetchone(self):
                return row

        class FakeConn:
            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

            def cursor(self):
                return FakeCursor()

            def commit(self):
                return None

        return FakeConn()

    def _fake_pymupdf_module(self, pages, image_extensions: dict[int, str] | None = None, needs_pass: bool = False):
        """构造 PDF reader 测试用的 PyMuPDF 模块替身。"""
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
        """构造 Excel reader 测试用的 xlrd 模块替身。"""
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
        """写入最小 PPTX fixture，按参数补充 notes、chart、image 等部件。"""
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
        """写入只包含图片引用的 PPTX fixture。"""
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
        """写入最小未压缩 PDF fixture。"""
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
        """用指定内容流写入最小 PDF fixture。"""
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
        """写入 page object 顺序错乱的最小 PDF fixture。"""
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
        """写入 Flate 压缩文本流的最小 PDF fixture。"""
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
        """写入十六进制文本编码的最小 PDF fixture。"""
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
        """写入只包含图片对象的最小 PDF fixture。"""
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
        """写入 Contents 数组形式的最小 PDF fixture。"""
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
        """写入包含两页并带自定义顺序的 PPTX fixture。"""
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
        """生成测试 PPTX slide 使用的 XML。"""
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
