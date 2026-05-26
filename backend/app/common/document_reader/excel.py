"""Spreadsheet reader。

XLSX 使用 openpyxl 的 read_only/data_only 模式，XLS 使用 xlrd，CSV 使用标准库 csv。
所有表格统一输出为 kind="sheet" 的 DocumentSection。
"""

import csv
import io
from pathlib import Path

from fastapi import HTTPException, status

from .types import DocumentSection
from .utils import normalize_text


_CSV_MIME_TYPES = {"text/csv"}
_XLS_MIME_TYPES = {"application/vnd.ms-excel"}
_XLSX_MIME_TYPES = {"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}


def read_excel(path: Path, mime_type: str | None = None) -> tuple[list[DocumentSection], list[str]]:
    """按后缀或 MIME type 分发到具体表格 reader。"""
    suffix = path.suffix.lower()
    normalized_mime = (mime_type or "").split(";", 1)[0].strip().lower()
    if suffix == ".xlsx" or normalized_mime in _XLSX_MIME_TYPES:
        return _read_xlsx(path)
    if suffix == ".xls" or normalized_mime in _XLS_MIME_TYPES:
        return _read_xls(path)
    if suffix == ".csv" or normalized_mime in _CSV_MIME_TYPES:
        return _read_csv(path)
    raise HTTPException(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        detail=f"Unsupported spreadsheet format: {path.name}.",
    )


def _read_xlsx(path: Path) -> tuple[list[DocumentSection], list[str]]:
    """读取 XLSX。

    data_only=True 读取公式缓存值；不会执行或重新计算公式。
    """
    try:
        from openpyxl import load_workbook
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="XLSX files require openpyxl for reading.",
        ) from exc

    try:
        workbook = load_workbook(path, read_only=True, data_only=True)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"XLSX could not be read: {exc}") from exc

    try:
        sections = [
            section
            for sheet_index, worksheet in enumerate(workbook.worksheets, start=1)
            for section in [_worksheet_section(sheet_index, worksheet.title, worksheet.iter_rows(values_only=True))]
            if section is not None
        ]
    finally:
        workbook.close()

    if not sections:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="XLSX contains no readable sheet data.")
    return sections, []


def _read_xls(path: Path) -> tuple[list[DocumentSection], list[str]]:
    """读取旧版 XLS。"""
    try:
        import xlrd
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="XLS files require xlrd for reading.",
        ) from exc

    try:
        workbook = xlrd.open_workbook(str(path), on_demand=True)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"XLS could not be read: {exc}") from exc

    try:
        sections = []
        for sheet_index, sheet_name in enumerate(workbook.sheet_names(), start=1):
            sheet = workbook.sheet_by_name(sheet_name)
            rows = ([sheet.cell_value(row_index, col_index) for col_index in range(sheet.ncols)] for row_index in range(sheet.nrows))
            section = _worksheet_section(sheet_index, sheet_name, rows)
            if section is not None:
                sections.append(section)
    finally:
        try:
            workbook.release_resources()
        except Exception:
            pass

    if not sections:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="XLS contains no readable sheet data.")
    return sections, []


def _read_csv(path: Path) -> tuple[list[DocumentSection], list[str]]:
    """读取 CSV，并用 Sniffer 尝试识别分隔符。"""
    raw = path.read_bytes()
    text, warnings = _decode_table_text(raw)
    sample = text[:4096]
    try:
        dialect = csv.Sniffer().sniff(sample)
    except csv.Error:
        dialect = csv.excel

    try:
        rows = list(csv.reader(io.StringIO(text), dialect))
    except csv.Error as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=f"CSV could not be parsed: {exc}") from exc

    section = _worksheet_section(1, Path(path.name).stem or "CSV", rows)
    if section is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="CSV contains no readable rows.")
    return [section], warnings


def _worksheet_section(index: int, title: str, rows) -> DocumentSection | None:
    """把 sheet 行数据转换成一个可索引的 section。

    单元格之间保留 tab，便于后续检索时仍能看出列边界。
    """
    text_rows = []
    row_count = 0
    column_count = 0
    for row in rows:
        cells = [_cell_text(value) for value in row]
        while cells and not cells[-1]:
            cells.pop()
        if not cells:
            continue
        row_count += 1
        column_count = max(column_count, len(cells))
        text_rows.append("\t".join(cells))

    text = "\n".join(text_rows).strip()
    if not text:
        return None
    return DocumentSection(
        index=index,
        kind="sheet",
        text=text,
        metadata={
            "sheet_name": title,
            "row_count": row_count,
            "column_count": column_count,
        },
    )


def _cell_text(value) -> str:
    """把表格单元格值转换成稳定文本表示。"""
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return normalize_text(str(value))


def _decode_table_text(raw: bytes) -> tuple[str, list[str]]:
    """CSV 编码兜底，优先照顾 UTF-8 和常见中文 Windows 编码。"""
    for encoding in ("utf-8", "utf-8-sig", "gb18030", "latin-1"):
        try:
            return raw.decode(encoding), []
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace"), ["Decoded CSV with replacement characters."]
