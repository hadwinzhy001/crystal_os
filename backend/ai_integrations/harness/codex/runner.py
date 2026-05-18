import os

from app.config import (
    CODEX_BIN,
    CODEX_SDK_MODEL,
    CODEX_SDK_PATH,
    CODEX_TIMEOUT_SECONDS,
    CODEX_WORKDIR,
)
from ai_integrations.harness.codex.sdk import load_codex_sdk
from ai_integrations.harness.codex.timeouts import timeout
from ai_integrations.harness.codex.types import CodexTurn


def _build_app_server_config(codex_bin: str = "", cwd: str = ""):
    AppServerConfig, _, _ = load_codex_sdk()
    codex_bin = codex_bin.strip()
    cwd = cwd.strip()

    if not codex_bin and not cwd:
        return None

    return AppServerConfig(
        codex_bin=codex_bin or None,
        cwd=cwd or None,
    )


def _login_with_api_key_if_supported(codex) -> None:
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return

    login_api_key = getattr(codex, "login_api_key", None)
    if callable(login_api_key):
        login_api_key(api_key)


def run_codex_turns(
    prompts: list[str],
    *,
    thread_id: str = "",
    model: str = CODEX_SDK_MODEL,
    codex_bin: str = CODEX_BIN,
    sdk_path: str = CODEX_SDK_PATH,
    timeout_seconds: int = CODEX_TIMEOUT_SECONDS,
    cwd: str = CODEX_WORKDIR,
) -> list[CodexTurn]:
    """Run prompts as consecutive turns on one Codex thread."""
    if not prompts:
        raise ValueError("At least one prompt is required.")

    _, ApprovalMode, Codex = load_codex_sdk(sdk_path)
    app_server_config = _build_app_server_config(codex_bin=codex_bin, cwd=cwd)
    turns: list[CodexTurn] = []

    with timeout(timeout_seconds):
        with Codex(config=app_server_config) as codex:
            _login_with_api_key_if_supported(codex)
            thread = (
                codex.thread_resume(thread_id, model=model, approval_mode=ApprovalMode.deny_all)
                if thread_id
                else codex.thread_start(model=model, approval_mode=ApprovalMode.deny_all)
            )

            for prompt in prompts:
                result = thread.run(prompt, approval_mode=ApprovalMode.deny_all)
                turns.append(
                    CodexTurn(
                        prompt=prompt,
                        response=result.final_response,
                        thread_id=thread.id,
                    )
                )

    return turns
