import signal
from contextlib import contextmanager

from ai_integrations.harness.codex.types import CodexRunTimeout


@contextmanager
def timeout(seconds: int):
    """用 SIGALRM 给同步 Codex 调用增加整体超时。"""
    if seconds <= 0:
        yield
        return

    def raise_timeout(_signum, _frame):
        raise CodexRunTimeout(f"Codex run timed out after {seconds} seconds.")

    previous_handler = signal.signal(signal.SIGALRM, raise_timeout)
    signal.alarm(seconds)
    try:
        yield
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM, previous_handler)
