import importlib.util
import sys
import types
from pathlib import Path
from unittest import mock

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]

common_pkg = types.ModuleType("app.common")
common_pkg.__path__ = [str(BACKEND_ROOT / "app" / "common")]
file_manager_pkg = types.ModuleType("app.common.file_manager")
file_manager_pkg.__path__ = [str(BACKEND_ROOT / "app" / "common" / "file_manager")]
file_manager_service = types.ModuleType("app.common.file_manager.service")
file_manager_service.get_file_download_url = lambda *args, **kwargs: {}
file_manager_service.get_file_metadata = lambda *args, **kwargs: {}
sys.modules.setdefault("app.common", common_pkg)
sys.modules.setdefault("app.common.file_manager", file_manager_pkg)
sys.modules["app.common.file_manager.service"] = file_manager_service

sources_service_spec = importlib.util.spec_from_file_location("sources_service", BACKEND_ROOT / "app" / "sources" / "service.py")
sources_service = importlib.util.module_from_spec(sources_service_spec)
sources_service_spec.loader.exec_module(sources_service)


class DeleteSourceCursor:
    def __init__(self, *, deleted_source_row, remaining_reference_row=None, deleted_file_row=None):
        """初始化 Source 删除测试专用游标。"""
        self.deleted_source_row = deleted_source_row
        self.remaining_reference_row = remaining_reference_row
        self.deleted_file_row = deleted_file_row
        self.executed = []
        self._last_query = ""

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False

    def execute(self, query, params=None):
        """记录测试中执行的 SQL 和参数。"""
        self.executed.append((query, params))
        self._last_query = query

    def fetchone(self):
        """根据最近执行的 SQL 返回对应语义的查询结果。"""
        if "UPDATE sources" in self._last_query:
            return self.deleted_source_row
        if "FROM sources" in self._last_query:
            return self.remaining_reference_row
        if "UPDATE files" in self._last_query:
            return self.deleted_file_row
        return None


class FakeConn:
    def __init__(self, cursor):
        """初始化测试替身对象。"""
        self.cursor_instance = cursor
        self.committed = False

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False

    def cursor(self):
        """返回预置的模拟游标。"""
        return self.cursor_instance

    def commit(self):
        self.committed = True


def test_delete_source_soft_deletes_unreferenced_file():
    """验证删除最后一个 Source 时会同步软删除底层文件。"""
    cursor = DeleteSourceCursor(
        deleted_source_row=("source-1", "file-1"),
        remaining_reference_row=None,
        deleted_file_row=("file-1",),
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
    cursor = DeleteSourceCursor(
        deleted_source_row=("source-1", "file-1"),
        remaining_reference_row=(1,),
    )
    conn = FakeConn(cursor)

    with mock.patch.object(sources_service, "get_conn", return_value=conn):
        result = sources_service.delete_user_source("user-1", "source-1")

    assert result["file_deleted"] is False
    assert conn.committed
    assert not any("UPDATE files" in query for query, _params in cursor.executed)


def test_delete_source_raises_when_source_not_found():
    """验证删除不存在的 Source 会返回 404。"""
    cursor = DeleteSourceCursor(deleted_source_row=None)
    conn = FakeConn(cursor)

    with mock.patch.object(sources_service, "get_conn", return_value=conn):
        with pytest.raises(Exception) as raised:
            sources_service.delete_user_source("user-1", "missing-source")

    assert getattr(raised.value, "status_code", None) == 404


def test_delete_source_reports_file_not_deleted_when_file_was_already_deleted():
    """验证文件已被删除时，删除 Source 的返回值仍保持稳定。"""
    cursor = DeleteSourceCursor(
        deleted_source_row=("source-1", "file-1"),
        remaining_reference_row=None,
        deleted_file_row=None,
    )
    conn = FakeConn(cursor)

    with mock.patch.object(sources_service, "get_conn", return_value=conn):
        result = sources_service.delete_user_source("user-1", "source-1")

    assert result["file_deleted"] is False
    assert conn.committed
    assert any("UPDATE files" in query for query, _params in cursor.executed)
