CREATE TABLE IF NOT EXISTS experiments (
 id uuid PRIMARY KEY, version integer NOT NULL DEFAULT 1 CHECK(version>0), name text NOT NULL,
 body jsonb NOT NULL, fingerprint text NOT NULL UNIQUE, source text NOT NULL CHECK(source IN ('manual','upload','demo')),
 occurred_on date NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS experiments_date ON experiments(occurred_on);
CREATE TABLE IF NOT EXISTS evaluation_runs (
 id uuid PRIMARY KEY, experiment_id uuid NOT NULL REFERENCES experiments(id),
 configuration_id text NOT NULL, seed integer NOT NULL CHECK(seed>=0), provider_id text NOT NULL, provider_version text NOT NULL,
 status text NOT NULL CHECK(status IN ('queued','running','completed','partial','failed')) DEFAULT 'queued',
 snapshot jsonb NOT NULL, metrics jsonb, request_key uuid NOT NULL UNIQUE,
 retry_of uuid UNIQUE REFERENCES evaluation_runs(id), lease uuid, heartbeat_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), started_at timestamptz, completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS evaluation_queue ON evaluation_runs(created_at) WHERE status IN ('queued','running');
CREATE INDEX IF NOT EXISTS evaluation_experiment ON evaluation_runs(experiment_id,configuration_id);
CREATE TABLE IF NOT EXISTS evaluation_outputs (
 run_id uuid NOT NULL REFERENCES evaluation_runs(id) ON DELETE CASCADE, variant_id text NOT NULL CHECK(variant_id IN ('A','B')),
 response jsonb, error jsonb, attempts integer NOT NULL CHECK(attempts BETWEEN 1 AND 3), latency_ms integer NOT NULL CHECK(latency_ms>=0),
 reused_from uuid REFERENCES evaluation_runs(id), PRIMARY KEY(run_id,variant_id),
 CHECK((response IS NOT NULL AND error IS NULL) OR (response IS NULL AND error IS NOT NULL))
);
