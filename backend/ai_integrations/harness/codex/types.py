from dataclasses import dataclass


class CodexSdkUnavailable(RuntimeError):
    pass


class CodexRunTimeout(TimeoutError):
    pass


@dataclass(frozen=True)
class CodexTurn:
    prompt: str
    response: str | None
    thread_id: str
