ALTER TABLE spaces
  ADD COLUMN IF NOT EXISTS codex_cwd TEXT,
  ADD COLUMN IF NOT EXISTS codex_sandbox VARCHAR(32) NOT NULL DEFAULT 'workspace_write',
  ADD COLUMN IF NOT EXISTS codex_approval_mode VARCHAR(32) NOT NULL DEFAULT 'deny_all',
  ADD COLUMN IF NOT EXISTS codex_memory_enabled BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE workbench_sessions
  ADD COLUMN IF NOT EXISTS sandbox VARCHAR(32) NOT NULL DEFAULT 'workspace_write',
  ADD COLUMN IF NOT EXISTS approval_mode VARCHAR(32) NOT NULL DEFAULT 'deny_all',
  ADD COLUMN IF NOT EXISTS memory_enabled BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE spaces
SET codex_cwd = '/workspace/owners/' || owner_id::text || '/spaces/' || id::text
WHERE codex_cwd IS NULL OR codex_cwd = '';

COMMENT ON COLUMN spaces.codex_cwd IS 'Codex working directory for this Space';
COMMENT ON COLUMN spaces.codex_sandbox IS 'Codex sandbox preset for this Space';
COMMENT ON COLUMN spaces.codex_approval_mode IS 'Codex approval behavior for this Space';
COMMENT ON COLUMN spaces.codex_memory_enabled IS 'Whether Codex memory is enabled for this Space';
COMMENT ON COLUMN workbench_sessions.sandbox IS 'Codex sandbox preset captured when the session was created';
COMMENT ON COLUMN workbench_sessions.approval_mode IS 'Codex approval mode captured when the session was created';
COMMENT ON COLUMN workbench_sessions.memory_enabled IS 'Codex memory setting captured when the session was created';
