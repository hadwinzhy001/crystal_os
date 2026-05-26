CREATE TABLE IF NOT EXISTS files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  filename VARCHAR(255) NOT NULL,
  size BIGINT NOT NULL,
  mime_type VARCHAR(255) NOT NULL DEFAULT 'application/octet-stream',
  storage_provider VARCHAR(32) NOT NULL,
  bucket VARCHAR(255),
  object_key TEXT NOT NULL,
  url TEXT NOT NULL,
  etag VARCHAR(128),
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'completed',
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  reader_supported BOOLEAN NOT NULL DEFAULT FALSE,
  reader_status VARCHAR(32) NOT NULL DEFAULT 'pending',
  reader_artifact_path TEXT,
  reader_section_count INTEGER NOT NULL DEFAULT 0,
  reader_text_chars INTEGER NOT NULL DEFAULT 0,
  reader_image_count INTEGER NOT NULL DEFAULT 0,
  reader_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_files_uploaded_by_created_at ON files (uploaded_by, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_files_deleted ON files (deleted);
