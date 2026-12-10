CREATE TABLE IF NOT EXISTS datasets (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  source text NOT NULL CHECK (source IN ('upload', 'sample')),
  row_count integer NOT NULL CHECK (row_count > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id uuid NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  customer_id text NOT NULL,
  variant text NOT NULL CHECK (variant IN ('A', 'B')),
  input text NOT NULL,
  converted smallint NOT NULL CHECK (converted IN (0, 1)),
  ordinal integer NOT NULL,
  UNIQUE (dataset_id, customer_id)
);
CREATE INDEX IF NOT EXISTS customers_dataset_order ON customers(dataset_id, ordinal);
CREATE TABLE IF NOT EXISTS runs (
  id uuid PRIMARY KEY,
  dataset_id uuid NOT NULL REFERENCES datasets(id),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','partial','failed')),
  config jsonb NOT NULL,
  lease uuid,
  heartbeat_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS runs_queue ON runs(created_at) WHERE status IN ('queued','running');
CREATE INDEX IF NOT EXISTS runs_dataset ON runs(dataset_id);
CREATE TABLE IF NOT EXISTS predictions (
  run_id uuid NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  customer_row_id uuid NOT NULL REFERENCES customers(id),
  probability double precision CHECK (probability BETWEEN 0 AND 1),
  error text,
  attempts integer NOT NULL,
  latency_ms integer NOT NULL,
  PRIMARY KEY (run_id, customer_row_id),
  CHECK ((probability IS NOT NULL AND error IS NULL) OR (probability IS NULL AND error IS NOT NULL))
);
