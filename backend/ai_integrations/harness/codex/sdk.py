import sys
from pathlib import Path

from app.config import CODEX_SDK_PATH
from ai_integrations.harness.codex.types import CodexSdkUnavailable


def sdk_source_path(sdk_path: str) -> Path | None:
    raw_path = sdk_path.strip()
    if not raw_path:
        return None

    path = Path(raw_path).expanduser()
    candidates = [
        path,
        path / "src",
        path / "sdk" / "python" / "src",
    ]

    for candidate in candidates:
        if (candidate / "openai_codex").is_dir():
            return candidate

    return None


def add_sdk_path_to_imports(sdk_path: str = CODEX_SDK_PATH) -> None:
    """Support a local Codex checkout while preferring the installed openai-codex package."""
    source_path = sdk_source_path(sdk_path)
    if source_path is None:
        return

    source_path_text = str(source_path)
    if source_path_text not in sys.path:
        sys.path.insert(0, source_path_text)


def load_codex_sdk(sdk_path: str = CODEX_SDK_PATH):
    """Load the experimental Codex Python SDK and normalize the missing-SDK error."""
    add_sdk_path_to_imports(sdk_path)

    try:
        from openai_codex import AppServerConfig, ApprovalMode, Codex
    except ImportError as exc:
        raise CodexSdkUnavailable(
            "Codex Python SDK is not importable. Set CODEX_SDK_PATH to a local Codex "
            "repo path, its sdk/python path, or its sdk/python/src path. You can also "
            "install the SDK into this environment when a published package is available."
        ) from exc

    return AppServerConfig, ApprovalMode, Codex
