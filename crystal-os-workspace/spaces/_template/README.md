# Space Workspace Template

Each real Space should be created under `/workspace/spaces/{space_id}` using this shape:

- `context/`: Space-local context files and summaries.
- `memory/`: Space-local durable memory/cache managed by the app.
- `skills/`: Space-private Codex skills, e.g. `skills/{skill_name}/SKILL.md`.

Shared skills live outside the Space at `/workspace/shared/skills`.
