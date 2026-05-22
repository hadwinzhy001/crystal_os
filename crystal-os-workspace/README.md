# Crystal OS Workspace

This directory is mounted into containers as `/workspace`.

Layout:

- `global/`: long-lived workspace for the global Codex assistant.
- `global/analysis/`: per-upload analysis workspaces owned by the global assistant, e.g. `global/analysis/{job_id}/`.
- `global/skills/`: global assistant skills, such as upload analysis and source classification.
- `spaces/`: per-space Codex workspaces, e.g. `spaces/{space_id}/`.
- `spaces/_template/`: template for new Space workspaces.
- `shared/skills/`: shared Codex skills available to all Space assistants, such as backend/frontend coding skills.

Skill loading:

- Global skills: `/workspace/global/skills/{skill_name}/SKILL.md`.
- Shared Space skills: `/workspace/shared/skills/{skill_name}/SKILL.md`.
- Space-private skills: `/workspace/spaces/{space_id}/skills/{skill_name}/SKILL.md`.
- A Codex turn can receive both as separate `SkillInput` entries while using `/workspace/spaces/{space_id}` as `cwd`.

Only this template structure should be committed. Runtime files created under these
folders are ignored by Git.
