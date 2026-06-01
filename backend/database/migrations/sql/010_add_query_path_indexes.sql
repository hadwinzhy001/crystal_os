-- Indexes aligned with the current application query paths.
-- Keep these in a separate migration so older schema migrations remain append-only.

CREATE INDEX IF NOT EXISTS idx_spaces_owner_created_at
  ON spaces (owner_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_spaces_owner_status_created_at
  ON spaces (owner_id, status, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_files_active_uploaded_by_created_at
  ON files (uploaded_by, created_at DESC)
  WHERE deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_files_active_created_at
  ON files (created_at DESC)
  WHERE deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_sources_active_owner_created_at
  ON sources (owner_id, created_at DESC)
  WHERE deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_sources_active_file_id
  ON sources (file_id)
  WHERE deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_workbench_sessions_owner_status_updated_at
  ON workbench_sessions (owner_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_workbench_sessions_space_agent_status_updated_at
  ON workbench_sessions (owner_id, space_id, agent_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_workbench_sessions_owner_thread_active
  ON workbench_sessions (owner_id, codex_thread_id)
  WHERE status = 'active' AND codex_thread_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_workbench_messages_session_role_created_at
  ON workbench_messages (session_id, role, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_model_pricing_lookup_latest
  ON model_pricing (provider, model, data_version DESC, created_at DESC, id DESC);
