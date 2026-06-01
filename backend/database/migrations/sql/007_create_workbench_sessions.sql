CREATE TABLE IF NOT EXISTS workbench_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  space_id VARCHAR(120) NOT NULL,
  agent_id VARCHAR(80) NOT NULL DEFAULT 'codex',
  codex_thread_id TEXT,
  workspace_path TEXT NOT NULL,
  sandbox VARCHAR(32) NOT NULL DEFAULT 'workspace_write',
  approval_mode VARCHAR(32) NOT NULL DEFAULT 'deny_all',
  memory_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  title TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '3 months',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workbench_sessions_owner_updated_at ON workbench_sessions (owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_workbench_sessions_space ON workbench_sessions (owner_id, space_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_workbench_sessions_thread ON workbench_sessions (codex_thread_id);
CREATE INDEX IF NOT EXISTS idx_workbench_sessions_expires_at ON workbench_sessions (expires_at);

CREATE TABLE IF NOT EXISTS workbench_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES workbench_sessions(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(32) NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'completed',
  duration_ms INTEGER,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workbench_messages_session_created_at ON workbench_messages (session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_workbench_messages_owner_created_at ON workbench_messages (owner_id, created_at DESC);

COMMENT ON TABLE workbench_sessions IS 'Workbench 会话表，持久化 Crystal OS session 到 Codex thread 的映射';
COMMENT ON COLUMN workbench_sessions.id IS 'Workbench session 唯一标识';
COMMENT ON COLUMN workbench_sessions.owner_id IS '会话所属用户 ID';
COMMENT ON COLUMN workbench_sessions.space_id IS '会话所属 Space ID；每个 Space 对应独立 Codex 工作目录';
COMMENT ON COLUMN workbench_sessions.agent_id IS '会话使用的 Agent ID';
COMMENT ON COLUMN workbench_sessions.codex_thread_id IS '底层 Codex thread ID，用于恢复会话';
COMMENT ON COLUMN workbench_sessions.workspace_path IS '底层 Codex cwd 路径';
COMMENT ON COLUMN workbench_sessions.memory_enabled IS '创建会话时捕获的 Codex memory 开关';
COMMENT ON COLUMN workbench_sessions.title IS '会话标题';
COMMENT ON COLUMN workbench_sessions.status IS '会话状态';
COMMENT ON COLUMN workbench_sessions.expires_at IS '会话保留到期时间，默认 3 个月';
COMMENT ON COLUMN workbench_sessions.created_at IS '会话创建时间';
COMMENT ON COLUMN workbench_sessions.updated_at IS '会话更新时间';

COMMENT ON TABLE workbench_messages IS 'Workbench 消息表，保存用户消息、助手回复和流式事件快照';
COMMENT ON COLUMN workbench_messages.id IS '消息唯一标识';
COMMENT ON COLUMN workbench_messages.session_id IS '所属 Workbench session ID';
COMMENT ON COLUMN workbench_messages.owner_id IS '消息所属用户 ID';
COMMENT ON COLUMN workbench_messages.role IS '消息角色，例如 user、assistant、event、error';
COMMENT ON COLUMN workbench_messages.content IS '消息展示文本';
COMMENT ON COLUMN workbench_messages.status IS '消息状态';
COMMENT ON COLUMN workbench_messages.duration_ms IS '该轮消息耗时，毫秒';
COMMENT ON COLUMN workbench_messages.raw_payload IS 'SDK 原始响应或流式事件快照';
COMMENT ON COLUMN workbench_messages.created_at IS '消息创建时间';
