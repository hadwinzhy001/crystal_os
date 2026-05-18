from dataclasses import dataclass


class CodexSdkUnavailable(RuntimeError):
    """Codex Python SDK 不可导入。"""

    pass


class CodexRunTimeout(TimeoutError):
    """Codex 单次运行超过配置的超时时间。"""

    pass


@dataclass(frozen=True)
class CodexTurn:
    """记录一次 Codex 对话轮次的输入、输出和 thread。"""

    prompt: str
    response: str | None
    thread_id: str
