# Crystal OS Workspace

This directory is mounted into containers as `/workspace`.

Layout:

- `.codex-auth.json`: optional seed auth file mounted from the host and copied into each owner's Codex home on first use.
- `owners/`: per-owner workspace roots, e.g. `owners/{owner_id}/`.
- `owners/{owner_id}/.codex/`: that owner's `CODEX_HOME`, used for Codex auth, config, state, logs, sessions, skills, and cache.
- `owners/{owner_id}/spaces/{space_id}/`: per-space Codex working directory.

Per-space workspace shape:

- `context/`: Space-local context files and summaries.
- `memory/`: Space-local durable memory/cache managed by the app.
- `skills/`: Space-private Codex skills, e.g. `skills/{skill_name}/SKILL.md`.

Runtime owner and Space files are created under `owners/` and should not be committed.
