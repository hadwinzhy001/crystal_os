CREATE TABLE IF NOT EXISTS model_pricing (
  id BIGSERIAL PRIMARY KEY,
  provider VARCHAR(64) NOT NULL,
  model VARCHAR(160) NOT NULL,
  currency VARCHAR(12) NOT NULL DEFAULT 'USD',
  unit INTEGER NOT NULL DEFAULT 1000000,
  input_per_1m NUMERIC(14, 6) NOT NULL DEFAULT 0,
  cached_input_per_1m NUMERIC(14, 6) NOT NULL DEFAULT 0,
  output_per_1m NUMERIC(14, 6) NOT NULL DEFAULT 0,
  data_version DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_model_pricing_provider_version ON model_pricing (provider, data_version DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_model_pricing_model_latest ON model_pricing (provider, model, data_version DESC, created_at DESC);

COMMENT ON TABLE model_pricing IS '模型价格快照表，每次同步只追加记录，保留价格历史';
COMMENT ON COLUMN model_pricing.id IS '价格记录自增 ID';
COMMENT ON COLUMN model_pricing.provider IS '模型服务提供方，例如 openai';
COMMENT ON COLUMN model_pricing.model IS '模型 ID';
COMMENT ON COLUMN model_pricing.currency IS '计价货币';
COMMENT ON COLUMN model_pricing.unit IS '价格单位对应的 token 数量，默认 1000000';
COMMENT ON COLUMN model_pricing.input_per_1m IS '输入 tokens 每 100 万价格';
COMMENT ON COLUMN model_pricing.cached_input_per_1m IS '缓存输入 tokens 每 100 万价格';
COMMENT ON COLUMN model_pricing.output_per_1m IS '输出 tokens 每 100 万价格';
COMMENT ON COLUMN model_pricing.data_version IS '价格数据版本日期';
COMMENT ON COLUMN model_pricing.created_at IS '记录创建时间';
