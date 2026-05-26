"""PowerPoint reader。

PPTX 优先使用 python-pptx 读取常规 slide 文本、图片和 speaker notes。
python-pptx 未完整暴露的 chart、diagram、comment、alt text、hidden slide 等信息，
通过少量 OOXML helper 补齐。旧版 PPT 先用 LibreOffice 转成 PPTX。
"""

import mimetypes
import posixpath
import re
import shutil
import subprocess
import tempfile
import zipfile
from contextlib import nullcontext
from pathlib import Path
from xml.etree import ElementTree

from fastapi import HTTPException, status
from platform_services.ocr import ocr_image_bytes

from .types import DocumentSection
from .utils import dedupe_preserve_order, has_non_placeholder_text, normalize_text, section_text


_PPTX_TEXT_NS = {"a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
_PPTX_REL_NS = {"r": "http://schemas.openxmlformats.org/package/2006/relationships"}
_PPTX_PRESENTATION_NS = {
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}
_PPTX_CHART_NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "c": "http://schemas.openxmlformats.org/drawingml/2006/chart",
}


def read_ppt(path: Path) -> tuple[list[DocumentSection], list[str]]:
    """把旧版 PowerPoint 转成 PPTX 后复用 PPTX reader。"""
    if not shutil.which("libreoffice"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Legacy PowerPoint files require LibreOffice for conversion before reading.",
        )
    with tempfile.TemporaryDirectory(prefix="crystal-ppt-") as temp_dir:
        result = subprocess.run(
            ["libreoffice", "--headless", "--convert-to", "pptx", "--outdir", temp_dir, str(path)],
            check=False,
            capture_output=True,
            text=True,
            timeout=180,
        )
        if result.returncode != 0:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"PPT conversion failed: {result.stderr.strip()[:300]}")
        converted = next(Path(temp_dir).glob("*.pptx"), None)
        if not converted:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="PPT conversion did not produce a PPTX file.")
        sections, warnings = read_pptx(converted)
        warnings.append("Legacy PowerPoint file was converted with LibreOffice before extraction.")
        return sections, warnings


def read_pptx(path: Path) -> tuple[list[DocumentSection], list[str]]:
    """读取 PPTX，优先走 python-pptx，失败时退回有限 OOXML 解析。"""
    warnings: list[str] = []
    sections = _read_pptx_with_python_pptx(path, warnings)
    if sections:
        return sections, warnings
    return _read_pptx_with_ooxml(path, warnings)


def _read_pptx_with_python_pptx(path: Path, warnings: list[str]) -> list[DocumentSection]:
    """使用 python-pptx 作为主读取路径。"""
    try:
        from pptx import Presentation
    except ImportError:
        warnings.append("python-pptx is not installed; using limited OOXML PowerPoint extraction.")
        return []

    try:
        presentation = Presentation(str(path))
    except Exception as exc:
        warnings.append(f"python-pptx could not open PPTX; using limited OOXML extraction: {exc}")
        return []

    sections: list[DocumentSection] = []
    archive_context = _open_pptx_archive(path, warnings)
    with (archive_context if archive_context is not None else nullcontext(None)) as archive:
        for fallback_index, slide in enumerate(presentation.slides, start=1):
            slide_index = _python_pptx_source_slide_index(slide) or fallback_index
            slide_text = _python_pptx_slide_text(slide)
            notes_text = _python_pptx_slide_notes_text(slide)
            root = _read_pptx_xml_root(archive, f"ppt/slides/slide{slide_index}.xml") if archive else None
            alt_text = _pptx_slide_alt_text(root) if root is not None else ""
            hidden = _pptx_slide_is_hidden(root) if root is not None else False
            chart_text = _pptx_slide_chart_text(archive, slide_index, warnings) if archive else ""
            diagram_text = _pptx_slide_diagram_text(archive, slide_index, warnings) if archive else ""
            comment_text = _pptx_slide_comment_text(archive, slide_index, warnings) if archive else ""
            images = _python_pptx_slide_images(slide) or (_pptx_slide_images(archive, slide_index) if archive else [])
            combined_text = _combine_slide_related_text(slide_text, alt_text, chart_text, diagram_text, comment_text, notes_text)
            ocr_applied = False
            # 纯图片幻灯片没有可抽取文本时，尝试对关联图片做 OCR。
            if archive and images and not has_non_placeholder_text(combined_text):
                ocr_text = _pptx_slide_image_ocr_text(archive, slide_index, warnings)
                if has_non_placeholder_text(ocr_text):
                    combined_text = ocr_text
                    ocr_applied = True
            sections.append(
                DocumentSection(
                    index=fallback_index,
                    kind="slide",
                    text=section_text(combined_text, "Slide", fallback_index, len(images)),
                    image_count=len(images),
                    images=images,
                    metadata={"source_slide_index": slide_index, "hidden": hidden, "ocr_applied": ocr_applied},
                )
            )
            if hidden:
                warnings.append(f"Slide {fallback_index} is marked hidden in the PowerPoint file.")
    if not sections:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="PPTX contains no slides.")
    return sections


def _read_pptx_with_ooxml(path: Path, warnings: list[str]) -> tuple[list[DocumentSection], list[str]]:
    """有限 OOXML fallback。

    这个路径主要用于 python-pptx 无法打开的最小 PPTX 或异常文件，保持核心文本能力。
    """
    sections: list[DocumentSection] = []
    try:
        archive_context = zipfile.ZipFile(path)
    except zipfile.BadZipFile as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"PPTX is not a valid zip archive: {exc}") from exc

    with archive_context as archive:
        slide_names = _pptx_slide_names_in_order(archive, warnings)
        if not slide_names:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="PPTX contains no slides.")
        for fallback_index, slide_name in enumerate(slide_names, start=1):
            slide_index = int(re.search(r"slide(\d+)\.xml", slide_name).group(1))
            try:
                root = ElementTree.fromstring(archive.read(slide_name))
                text = "\n".join(node.text for node in root.findall(".//a:t", _PPTX_TEXT_NS) if node.text)
                alt_text = _pptx_slide_alt_text(root)
                hidden = _pptx_slide_is_hidden(root)
            except ElementTree.ParseError as exc:
                warnings.append(f"Slide {slide_index} XML parse failed: {exc}")
                text = ""
                alt_text = ""
                hidden = False
            notes_text = _pptx_slide_notes_text(archive, slide_index, warnings)
            chart_text = _pptx_slide_chart_text(archive, slide_index, warnings)
            diagram_text = _pptx_slide_diagram_text(archive, slide_index, warnings)
            comment_text = _pptx_slide_comment_text(archive, slide_index, warnings)
            combined_text = _combine_slide_related_text(text, alt_text, chart_text, diagram_text, comment_text, notes_text)
            images = _pptx_slide_images(archive, slide_index)
            ocr_applied = False
            if images and not has_non_placeholder_text(combined_text):
                ocr_text = _pptx_slide_image_ocr_text(archive, slide_index, warnings)
                if has_non_placeholder_text(ocr_text):
                    combined_text = ocr_text
                    ocr_applied = True
            sections.append(
                DocumentSection(
                    index=fallback_index,
                    kind="slide",
                    text=section_text(combined_text, "Slide", fallback_index, len(images)),
                    image_count=len(images),
                    images=images,
                    metadata={"source_slide_index": slide_index, "hidden": hidden, "ocr_applied": ocr_applied},
                )
            )
            if hidden:
                warnings.append(f"Slide {fallback_index} is marked hidden in the PowerPoint file.")
    return sections, warnings


def _open_pptx_archive(path: Path, warnings: list[str]):
    try:
        return zipfile.ZipFile(path)
    except zipfile.BadZipFile as exc:
        warnings.append(f"PPTX is not a valid zip archive for related OOXML extraction: {exc}")
        return None


def _read_pptx_xml_root(archive: zipfile.ZipFile | None, name: str) -> ElementTree.Element | None:
    if archive is None or name not in archive.namelist():
        return None
    try:
        return ElementTree.fromstring(archive.read(name))
    except ElementTree.ParseError:
        return None


def _python_pptx_source_slide_index(slide) -> int | None:
    """返回源文件中的 slideN.xml 编号，用来读取对应关系文件。"""
    partname = str(getattr(getattr(slide, "part", None), "partname", "") or "")
    match = re.search(r"slide(\d+)\.xml$", partname)
    return int(match.group(1)) if match else None


def _python_pptx_slide_text(slide) -> str:
    parts = []
    for shape in slide.shapes:
        value = normalize_text(getattr(shape, "text", "") or "")
        if value:
            parts.append(value)
    return "\n".join(parts)


def _python_pptx_slide_notes_text(slide) -> str:
    try:
        if not slide.has_notes_slide:
            return ""
        text_frame = slide.notes_slide.notes_text_frame
        return normalize_text(text_frame.text or "")
    except Exception:
        return ""


def _python_pptx_slide_images(slide) -> list[dict]:
    images = []
    try:
        rels = slide.part.rels.values()
    except Exception:
        return images
    for rel in rels:
        rel_type = getattr(rel, "reltype", "") or ""
        if "image" not in rel_type:
            continue
        target = getattr(rel, "target_ref", "") or ""
        target_part = getattr(rel, "target_part", None)
        images.append(
            {
                "relationship_id": getattr(rel, "rId", None),
                "target": target,
                "content_type": getattr(target_part, "content_type", None) or _image_content_type_from_name(target),
            }
        )
    return images


def _pptx_slide_names_in_order(archive: zipfile.ZipFile, warnings: list[str]) -> list[str]:
    ordered_slide_names = _pptx_ordered_slide_names_from_presentation(archive, warnings)
    if ordered_slide_names:
        return ordered_slide_names
    return sorted(
        [name for name in archive.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", name)],
        key=lambda name: int(re.search(r"slide(\d+)\.xml", name).group(1)),
    )


def _pptx_ordered_slide_names_from_presentation(archive: zipfile.ZipFile, warnings: list[str]) -> list[str]:
    """按 presentation.xml 中的关系顺序还原真实播放顺序。"""
    if "ppt/presentation.xml" not in archive.namelist() or "ppt/_rels/presentation.xml.rels" not in archive.namelist():
        return []
    try:
        presentation_root = ElementTree.fromstring(archive.read("ppt/presentation.xml"))
        rels_root = ElementTree.fromstring(archive.read("ppt/_rels/presentation.xml.rels"))
    except ElementTree.ParseError as exc:
        warnings.append(f"PPTX presentation order XML parse failed: {exc}")
        return []
    rel_targets = {
        rel.attrib.get("Id"): _pptx_resolve_related_path("ppt/presentation.xml", rel.attrib.get("Target") or "")
        for rel in rels_root.findall("r:Relationship", _PPTX_REL_NS)
        if rel.attrib.get("Id") and rel.attrib.get("Target")
    }
    ordered_slide_names = []
    for slide_ref in presentation_root.findall(".//p:sldId", _PPTX_PRESENTATION_NS):
        relationship_id = slide_ref.attrib.get(f"{{{_PPTX_PRESENTATION_NS['r']}}}id")
        slide_name = rel_targets.get(relationship_id)
        if not slide_name:
            continue
        if slide_name in archive.namelist():
            ordered_slide_names.append(slide_name)
        else:
            warnings.append(f"PPTX presentation order points to a missing slide: {slide_name}")
    return dedupe_preserve_order(ordered_slide_names)


def _pptx_slide_images(archive: zipfile.ZipFile, slide_index: int) -> list[dict]:
    """读取 slide 关联图片的轻量元数据，不读取图片内容。"""
    rels_name = f"ppt/slides/_rels/slide{slide_index}.xml.rels"
    if rels_name not in archive.namelist():
        return []
    try:
        root = ElementTree.fromstring(archive.read(rels_name))
        images = []
        for rel in root.findall("r:Relationship", _PPTX_REL_NS):
            rel_type = rel.attrib.get("Type") or ""
            if "image" not in rel_type:
                continue
            target = rel.attrib.get("Target") or ""
            images.append(
                {
                    "relationship_id": rel.attrib.get("Id"),
                    "target": target,
                    "content_type": _image_content_type_from_name(target),
                }
            )
        return images
    except ElementTree.ParseError:
        return []


def _pptx_slide_image_ocr_text(archive: zipfile.ZipFile, slide_index: int, warnings: list[str]) -> str:
    """对图片型幻灯片的关联图片做 OCR，并合并识别文本。"""
    parts = []
    for image_path in _pptx_slide_related_paths(archive, slide_index, "image"):
        try:
            image_bytes = archive.read(image_path)
        except KeyError:
            warnings.append(f"Slide {slide_index} image relationship points to a missing file.")
            continue
        text = ocr_image_bytes(image_bytes, Path(image_path).suffix, warnings, f"Slide {slide_index} image {image_path}")
        if text:
            parts.append(text)
    return "\n".join(dedupe_preserve_order(parts))


def _pptx_slide_notes_text(archive: zipfile.ZipFile, slide_index: int, warnings: list[str]) -> str:
    notes_path = _pptx_slide_related_paths(archive, slide_index, "notesSlide")[:1]
    if not notes_path:
        return ""
    try:
        root = ElementTree.fromstring(archive.read(notes_path[0]))
        return "\n".join(node.text for node in root.findall(".//a:t", _PPTX_TEXT_NS) if node.text)
    except KeyError:
        warnings.append(f"Slide {slide_index} notes relationship points to a missing file.")
    except ElementTree.ParseError as exc:
        warnings.append(f"Slide {slide_index} notes XML parse failed: {exc}")
    return ""


def _pptx_slide_chart_text(archive: zipfile.ZipFile, slide_index: int, warnings: list[str]) -> str:
    """读取图表标题和分类/数据点文本。"""
    chart_text_parts = []
    for chart_path in _pptx_slide_related_paths(archive, slide_index, "chart"):
        try:
            root = ElementTree.fromstring(archive.read(chart_path))
        except KeyError:
            warnings.append(f"Slide {slide_index} chart relationship points to a missing file.")
            continue
        except ElementTree.ParseError as exc:
            warnings.append(f"Slide {slide_index} chart XML parse failed: {exc}")
            continue
        chart_text_parts.extend(_pptx_chart_text_parts(root))
    return "\n".join(dedupe_preserve_order(chart_text_parts))


def _pptx_slide_diagram_text(archive: zipfile.ZipFile, slide_index: int, warnings: list[str]) -> str:
    diagram_text_parts = []
    for diagram_path in _pptx_slide_related_paths(archive, slide_index, "diagramData"):
        try:
            root = ElementTree.fromstring(archive.read(diagram_path))
        except KeyError:
            warnings.append(f"Slide {slide_index} diagram relationship points to a missing file.")
            continue
        except ElementTree.ParseError as exc:
            warnings.append(f"Slide {slide_index} diagram XML parse failed: {exc}")
            continue
        diagram_text_parts.extend(_ooxml_text_parts(root))
    return "\n".join(dedupe_preserve_order(diagram_text_parts))


def _pptx_slide_comment_text(archive: zipfile.ZipFile, slide_index: int, warnings: list[str]) -> str:
    comment_text_parts = []
    for comment_path in _pptx_slide_related_paths(archive, slide_index, "comments"):
        try:
            root = ElementTree.fromstring(archive.read(comment_path))
        except KeyError:
            warnings.append(f"Slide {slide_index} comments relationship points to a missing file.")
            continue
        except ElementTree.ParseError as exc:
            warnings.append(f"Slide {slide_index} comments XML parse failed: {exc}")
            continue
        comment_text_parts.extend(_ooxml_text_parts(root))
    return "\n".join(dedupe_preserve_order(comment_text_parts))


def _pptx_chart_text_parts(root: ElementTree.Element) -> list[str]:
    parts = [node.text for node in root.findall(".//a:t", _PPTX_CHART_NS) if node.text]
    parts.extend(node.text for node in root.findall(".//c:pt/c:v", _PPTX_CHART_NS) if node.text)
    return [normalize_text(part) for part in parts if normalize_text(part)]


def _ooxml_text_parts(root: ElementTree.Element) -> list[str]:
    """从不同 OOXML 子文档中提取常见文本节点。"""
    parts = []
    for node in root.iter():
        local_name = node.tag.rsplit("}", 1)[-1]
        if local_name not in {"t", "text"}:
            continue
        value = normalize_text(node.text or "")
        if value:
            parts.append(value)
    return parts


def _pptx_slide_alt_text(root: ElementTree.Element) -> str:
    parts = []
    for node in root.iter():
        for attribute in ("title", "descr"):
            value = normalize_text(node.attrib.get(attribute) or "")
            if value:
                parts.append(value)
    return "\n".join(dedupe_preserve_order(parts))


def _pptx_slide_is_hidden(root: ElementTree.Element) -> bool:
    value = str(root.attrib.get("show") or "").strip().lower()
    return value in {"0", "false"}


def _pptx_slide_related_paths(archive: zipfile.ZipFile, slide_index: int, relationship_keyword: str) -> list[str]:
    """从 slide 的 .rels 文件里找 notes/chart/diagram/comment/image 等关联资源。"""
    rels_name = f"ppt/slides/_rels/slide{slide_index}.xml.rels"
    if rels_name not in archive.namelist():
        return []
    try:
        root = ElementTree.fromstring(archive.read(rels_name))
    except ElementTree.ParseError:
        return []
    paths = []
    for rel in root.findall("r:Relationship", _PPTX_REL_NS):
        rel_type = rel.attrib.get("Type") or ""
        if relationship_keyword not in rel_type:
            continue
        target = rel.attrib.get("Target") or ""
        if not target:
            continue
        paths.append(_pptx_resolve_related_path(f"ppt/slides/slide{slide_index}.xml", target))
    return paths


def _pptx_resolve_related_path(base_path: str, target: str) -> str:
    if target.startswith("/"):
        return target.lstrip("/")
    return posixpath.normpath(posixpath.join(posixpath.dirname(base_path), target))


def _combine_slide_related_text(slide_text: str, alt_text: str = "", chart_text: str = "", diagram_text: str = "", comment_text: str = "", notes_text: str = "") -> str:
    """把 slide 主文本和周边上下文合并成一个可索引文本块。"""
    normalized_slide_text = normalize_text(slide_text)
    normalized_alt_text = normalize_text(alt_text)
    normalized_notes_text = normalize_text(notes_text)
    normalized_chart_text = normalize_text(chart_text)
    normalized_diagram_text = normalize_text(diagram_text)
    normalized_comment_text = normalize_text(comment_text)
    parts = []
    if normalized_slide_text:
        parts.append(normalized_slide_text)
    if normalized_alt_text:
        parts.append(f"Alt text:\n{normalized_alt_text}")
    if normalized_chart_text:
        parts.append(f"Charts:\n{normalized_chart_text}")
    if normalized_diagram_text:
        parts.append(f"Diagrams:\n{normalized_diagram_text}")
    if normalized_comment_text:
        parts.append(f"Comments:\n{normalized_comment_text}")
    if normalized_notes_text:
        parts.append(f"Speaker notes:\n{normalized_notes_text}")
    return "\n\n".join(parts)


def _image_content_type_from_name(name: str) -> str | None:
    content_type, _ = mimetypes.guess_type(name)
    return content_type
