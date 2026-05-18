import argparse

from app.config import (
    CODEX_BIN,
    CODEX_SDK_MODEL,
    CODEX_SDK_PATH,
    CODEX_TIMEOUT_SECONDS,
    CODEX_WORKDIR,
)
from ai_integrations.harness.codex.runner import run_codex_turns
from ai_integrations.harness.codex.types import CodexRunTimeout, CodexSdkUnavailable


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Codex SDK turns through the backend harness.")
    parser.add_argument("prompts", nargs="+", help="One or more prompts to send as consecutive turns.")
    parser.add_argument("--thread-id", default="", help="Resume an existing Codex thread id.")
    parser.add_argument("--model", default=CODEX_SDK_MODEL, help="Codex model to use.")
    parser.add_argument("--codex-bin", default=CODEX_BIN, help="Path to a local codex binary.")
    parser.add_argument("--sdk-path", default=CODEX_SDK_PATH, help="Path to a local Codex repo, sdk/python, or sdk/python/src.")
    parser.add_argument("--timeout", default=CODEX_TIMEOUT_SECONDS, type=int, help="Whole run timeout in seconds. Use 0 to disable.")
    parser.add_argument("--cwd", default=CODEX_WORKDIR, help="Working directory for the Codex app-server.")
    args = parser.parse_args()

    try:
        turns = run_codex_turns(
            args.prompts,
            thread_id=args.thread_id,
            model=args.model,
            codex_bin=args.codex_bin,
            sdk_path=args.sdk_path,
            timeout_seconds=args.timeout,
            cwd=args.cwd,
        )
    except (CodexSdkUnavailable, CodexRunTimeout, RuntimeError) as error:
        parser.exit(2, f"error: {error}\n")

    for index, turn in enumerate(turns, start=1):
        print(f"\n--- turn {index} ---")
        print(f"thread_id: {turn.thread_id}")
        print(f"user: {turn.prompt}")
        print(f"codex: {turn.response or ''}")


if __name__ == "__main__":
    main()
