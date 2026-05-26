import importlib.util
import sys
import types
from pathlib import Path
from unittest import mock

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

if "fastapi" not in sys.modules:
    fastapi = types.ModuleType("fastapi")

    class HTTPException(Exception):
        def __init__(self, status_code=None, detail=None):
            """初始化测试替身对象。"""
            super().__init__(detail)
            self.status_code = status_code
            self.detail = detail

    fastapi.HTTPException = HTTPException
    fastapi.status = types.SimpleNamespace(
        HTTP_400_BAD_REQUEST=400,
        HTTP_404_NOT_FOUND=404,
        HTTP_415_UNSUPPORTED_MEDIA_TYPE=415,
        HTTP_422_UNPROCESSABLE_ENTITY=422,
        HTTP_500_INTERNAL_SERVER_ERROR=500,
    )
    sys.modules["fastapi"] = fastapi

database_pkg = types.ModuleType("database")
database_pkg.__path__ = [str(BACKEND_ROOT / "database")]
database_connection = types.ModuleType("database.connection")
database_connection.get_conn = lambda: None
sys.modules.setdefault("database", database_pkg)
sys.modules["database.connection"] = database_connection

file_manager_service = types.ModuleType("app.common.file_manager.service")
file_manager_service.get_file_download_url = lambda *args, **kwargs: {}
file_manager_service.get_file_metadata = lambda *args, **kwargs: {}
sys.modules["app.common.file_manager.service"] = file_manager_service

sources_service_spec = importlib.util.spec_from_file_location("sources_service", BACKEND_ROOT / "app" / "sources" / "service.py")
sources_service = importlib.util.module_from_spec(sources_service_spec)
sources_service_spec.loader.exec_module(sources_service)


class FakeCursor:
    def __init__(self, fetch_results):
        """初始化测试替身对象。"""
        self.fetch_results = list(fetch_results)
        self.executed = []

    def __enter__(self):
        """支持 with 语句进入测试替身上下文。"""
        return self

    def __exit__(self, exc_type, exc, tb):
        """支持 with 语句退出测试替身上下文。"""
        return False

    def execute(self, query, params=None):
        """记录测试中执行的 SQL 和参数。"""
        self.executed.append((query, params))

    def fetchone(self):
        """按预设顺序返回一条模拟查询结果。"""
        if not self.fetch_results:
            return None
        return self.fetch_results.pop(0)


class FakeConn:
    def __init__(self, cursor):
        """初始化测试替身对象。"""
        self.cursor_instance = cursor
        self.committed = False

    def __enter__(self):
        """支持 with 语句进入测试替身上下文。"""
        return self

    def __exit__(self, exc_type, exc, tb):
        """支持 with 语句退出测试替身上下文。"""
        return False

    def cursor(self):
        """返回预置的模拟游标。"""
        return self.cursor_instance

    def commit(self):
        """记录事务已经提交。"""
        self.committed = True


def test_delete_source_soft_deletes_unreferenced_file():
    """验证删除最后一个 Source 时会同步软删除底层文件。"""
    cursor = FakeCursor(
        [
            ("source-1", "file-1"),
            None,
            ("file-1",),
        ]
    )
    conn = FakeConn(cursor)

    with mock.patch.object(sources_service, "get_conn", return_value=conn):
        result = sources_service.delete_user_source("user-1", "source-1")

    assert result == {
        "id": "source-1",
        "deleted": True,
        "soft_deleted": True,
        "file_id": "file-1",
        "file_deleted": True,
    }
    assert conn.committed
    assert any("UPDATE files" in query for query, _params in cursor.executed)


def test_delete_source_keeps_file_when_other_sources_reference_it():
    """验证文件仍被其他 Source 引用时不会被软删除。"""
    cursor = FakeCursor(
        [
            ("source-1", "file-1"),
            (1,),
        ]
    )
    conn = FakeConn(cursor)

    with mock.patch.object(sources_service, "get_conn", return_value=conn):
        result = sources_service.delete_user_source("user-1", "source-1")

    assert result["file_deleted"] is False
    assert conn.committed
    assert not any("UPDATE files" in query for query, _params in cursor.executed)


def test_delete_source_raises_when_source_not_found():
    """验证删除不存在的 Source 会返回 404。"""
    cursor = FakeCursor([None])
    conn = FakeConn(cursor)

    with mock.patch.object(sources_service, "get_conn", return_value=conn):
        with pytest.raises(Exception) as raised:
            sources_service.delete_user_source("user-1", "missing-source")

    assert getattr(raised.value, "status_code", None) == 404
