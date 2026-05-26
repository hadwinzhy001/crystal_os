CREATE TABLE IF NOT EXISTS sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  space_id UUID REFERENCES spaces(id) ON DELETE SET NULL,
  analysis_requirement TEXT NOT NULL DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'completed',
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sources_owner_created_at ON sources (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sources_file_id ON sources (file_id);
CREATE INDEX IF NOT EXISTS idx_sources_space_id ON sources (space_id);
CREATE INDEX IF NOT EXISTS idx_sources_deleted ON sources (deleted);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'files'
      AND column_name = 'biz_type'
  ) THEN
    EXECUTE $migrate$
      INSERT INTO sources (owner_id, file_id, space_id, analysis_requirement, status, deleted, deleted_at, created_at, updated_at)
      SELECT
        f.uploaded_by,
        f.id,
        sp.id,
        COALESCE(f.analysis_requirement, ''),
        f.status,
        f.deleted,
        f.deleted_at,
        f.created_at,
        f.updated_at
      FROM files f
      LEFT JOIN spaces sp
        ON sp.id::text = f.biz_id
       AND sp.owner_id = f.uploaded_by
      WHERE f.biz_type = 'source'
        AND f.uploaded_by IS NOT NULL
        AND NOT EXISTS (
          SELECT 1
          FROM sources
          WHERE sources.file_id = f.id
        )
    $migrate$;
  END IF;
END $$;

DROP INDEX IF EXISTS idx_files_biz;
ALTER TABLE files DROP COLUMN IF EXISTS biz_type;
ALTER TABLE files DROP COLUMN IF EXISTS biz_id;
ALTER TABLE files DROP COLUMN IF EXISTS analysis_requirement;

COMMENT ON TABLE sources IS 'Sources 业务表，保存输入来源和文件资产之间的业务关系';
COMMENT ON COLUMN sources.id IS 'Source 唯一标识';
COMMENT ON COLUMN sources.owner_id IS 'Source 所属用户 ID';
COMMENT ON COLUMN sources.file_id IS '关联的文件资产 ID';
COMMENT ON COLUMN sources.space_id IS '关联的 Space ID';
COMMENT ON COLUMN sources.analysis_requirement IS 'Source 分析要求或读取提示';
COMMENT ON COLUMN sources.status IS 'Source 业务状态';
COMMENT ON COLUMN sources.deleted IS 'Source 是否已软删除';
COMMENT ON COLUMN sources.deleted_at IS 'Source 软删除时间';
COMMENT ON COLUMN sources.created_at IS 'Source 创建时间';
COMMENT ON COLUMN sources.updated_at IS 'Source 更新时间';
