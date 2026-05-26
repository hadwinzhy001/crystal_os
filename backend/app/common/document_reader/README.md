# Document Reader

`document_reader` 负责把上传的源文件转换成统一的阅读结果，供前端预览使用。

## 目录结构

- `core.py`：对外 reader API、文件类型分发和能力报告。
- `pdf.py`：PDF 读取，基于 PyMuPDF。
- `ppt.py`：PowerPoint 读取。旧版 `.ppt/.pps/.pot` 会先用 LibreOffice 转成 PPTX，再走 PPTX 读取逻辑。
- `excel.py`：表格读取，支持 `.xlsx`、`.xls`、`.csv`。
- `text.py`：纯文本类文件读取。
- `types.py`：共享的 `DocumentSection` 数据结构。
- `utils.py`：共享文本处理、JSON 原子写入和小工具函数。

OCR 不放在 `document_reader` 里实现。格式 reader 只负责在必要时把图片内容准备好，
再调用 `platform_services.ocr` 的统一 OCR 接口。具体 provider 在
`platform_services/ocr/PaddleOCR/` 下维护。

包入口会继续导出其他模块使用的公共 API：

```python
from app.common.document_reader import read_document, reader_capabilities
```

## 支持格式

- PDF：`.pdf`、`application/pdf`
- PowerPoint OOXML：`.pptx`、`.pptm`、`.ppsx`、`.ppsm`、`.potx`、`.potm`
- 旧版 PowerPoint：`.ppt`、`.pps`、`.pot`
- 表格：`.xlsx`、`.xls`、`.csv`
- 文本类文件：`.txt`、`.md`、`.markdown`、`.json`、`.log`

没有扩展名的上传文件也可以读取，只要 MIME type 能映射到上述类型。

## 第三方依赖

- PDF：使用 `PyMuPDF`。
- PPTX：使用 `python-pptx` 读取常规 slide 文本、图片和 speaker notes；chart、diagram、comment、alt text、hidden slide、relationship metadata 这些库没有完整覆盖的部分，保留少量 OOXML helper。
- 旧版 PPT：使用系统 `libreoffice` 命令转换。
- XLSX：使用 `openpyxl`。
- XLS：使用 `xlrd`。
- CSV：使用 Python 标准库 `csv`。
- OCR：通过 `platform_services.ocr` 调用 OCR provider；当前支持本地 `paddleocr`。

当前不再使用 `pypdf` 和 `pdftotext`。之前手写的 PDF fallback parser 也已经移除，统一交给 PyMuPDF。

## 输出模型

各格式 reader 返回：

```python
tuple[list[DocumentSection], list[str]]
```

`DocumentSection` 表示一个逻辑片段：

- PDF：每页一个 section，`kind="page"`
- PPTX/PPT：每页幻灯片一个 section，`kind="slide"`
- XLSX/XLS/CSV：每个非空 sheet 一个 section，`kind="sheet"`
- 文本类文件：整个文件一个 section，`kind="document"`

`read_document()` 会把 sections 包装成持久化 payload，包含：

- `sections`
- `content_flags`
- `warnings`

格式 reader 只负责内容抽取和必要的图片准备。OCR provider 的启动、停止和调用放在
`platform_services.ocr`；OCR 标记、source metadata 这些应用层语义都放在
`core.py`。

## 新增格式

1. 新增一个 reader module，或扩展现有格式 module。
2. 在 `core.py` 里添加后缀和 MIME type 映射。
3. 在 `read_document()` 里分发新的 document type。
4. 在 `reader_capabilities()` 里补充能力报告。
5. 增加测试，覆盖按扩展名识别和按 MIME type 识别两条路径。

文件格式解析优先使用成熟第三方组件。只有第三方库没有暴露的少量能力，才保留小范围自定义 XML 或二进制解析。
