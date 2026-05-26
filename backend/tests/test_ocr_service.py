import sys
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from platform_services.ocr import service as ocr_service
from platform_services.ocr.PaddleOCR import provider as paddleocr_provider


def setup_function():
    """每个 OCR 测试前清空 provider 运行态，避免状态泄漏。"""
    ocr_service._RUNNING_PROVIDERS.clear()
    paddleocr_provider._ENGINE = None
    paddleocr_provider._ENGINES.clear()


def teardown_function():
    """每个 OCR 测试后清空 provider 运行态，避免影响后续测试。"""
    ocr_service._RUNNING_PROVIDERS.clear()
    paddleocr_provider._ENGINE = None
    paddleocr_provider._ENGINES.clear()


def test_ocr_capabilities_reports_paddleocr():
    """验证 OCR 能力接口会报告 PaddleOCR provider。"""
    with mock.patch.object(paddleocr_provider, "available", return_value=True):
        capabilities = ocr_service.ocr_capabilities()

    assert capabilities["available"]
    assert capabilities["default_provider"] == "paddleocr"
    assert list(capabilities["providers"]) == ["paddleocr"]
    assert capabilities["providers"]["paddleocr"]["available"]
    assert capabilities["providers"]["paddleocr"]["model"] == "PP-OCRv5"


def test_start_and_stop_paddleocr_provider():
    """验证 PaddleOCR provider 可以启动和停止。"""
    with mock.patch.object(paddleocr_provider, "available", return_value=True), mock.patch.object(paddleocr_provider, "_engine", return_value=object()):
        started = ocr_service.start_ocr("paddleocr")
        stopped = ocr_service.stop_ocr("paddleocr")

    assert started == {"running": True, "provider": "paddleocr", "available": True}
    assert stopped == {"running": False, "provider": "paddleocr"}


def test_ocr_image_bytes_returns_empty_when_paddleocr_is_unavailable():
    """验证 PaddleOCR 不可用时 OCR 返回空文本。"""
    with mock.patch.object(paddleocr_provider, "available", return_value=False):
        text = ocr_service.ocr_image_bytes(b"image", ".png", [], "unit-test")

    assert text == ""


def test_ocr_image_bytes_can_use_paddleocr_provider():
    """验证 OCR 图片识别会把参数传给 PaddleOCR provider。"""
    fake_predict = mock.Mock(return_value=[{"rec_texts": ["paddle", "ocr"]}])
    fake_engine = SimpleNamespace(predict=fake_predict)
    with mock.patch.object(paddleocr_provider, "available", return_value=True), mock.patch.object(paddleocr_provider, "_engine", return_value=fake_engine) as engine:
        text = ocr_service.ocr_image_bytes(
            b"image",
            ".png",
            [],
            "unit-test",
            provider="paddleocr",
            options={"text_recognition_model_name": "PP-OCRv5_mobile_rec", "text_det_limit_side_len": 1280},
        )

    assert text == "paddle\nocr"
    engine.assert_called_once_with({"text_recognition_model_name": "PP-OCRv5_mobile_rec", "text_det_limit_side_len": 1280})
    fake_predict.assert_called_once()


def test_ocr_router_recognize_endpoint():
    """验证 OCR router 的识别接口会调用平台 OCR 服务。"""
    pytest.importorskip("fastapi.testclient")
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from platform_services.ocr import router as ocr_router

    def fake_current_user():
        """返回测试接口使用的模拟登录用户。"""
        return {"id": "test-user"}

    app_router = ocr_router.create_router(fake_current_user)

    app = FastAPI()
    app.include_router(app_router)
    client = TestClient(app)

    with mock.patch.object(ocr_router, "ocr_image_bytes", return_value="router text") as ocr_image_bytes:
        response = client.post(
            "/ocr/recognize?provider=paddleocr&text_detection_model_name=PP-OCRv5_mobile_det&text_recognition_model_name=PP-OCRv5_mobile_rec&text_det_limit_side_len=1280&text_det_limit_type=max",
            files={"file": ("sample.png", b"image", "image/png")},
        )

    assert response.status_code == 200
    assert response.json() == {"provider": "paddleocr", "text": "router text", "warnings": []}
    assert ocr_image_bytes.call_args.kwargs["options"] == {
        "text_detection_model_name": "PP-OCRv5_mobile_det",
        "text_recognition_model_name": "PP-OCRv5_mobile_rec",
        "text_det_limit_side_len": 1280,
        "text_det_limit_type": "max",
    }
