ALTER TABLE customers ADD COLUMN IF NOT EXISTS question text;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS customer_response text;
UPDATE customers SET question=input WHERE question IS NULL;
ALTER TABLE customers ALTER COLUMN question SET NOT NULL;
CREATE TABLE IF NOT EXISTS simulations (
  run_id uuid NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  variant text NOT NULL CHECK (variant IN ('A','B')),
  population_size integer CHECK (population_size BETWEEN 1 AND 10000),
  converted_count integer CHECK (converted_count >= 0),
  not_converted_count integer CHECK (not_converted_count >= 0),
  error text,
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 3),
  latency_ms integer NOT NULL CHECK (latency_ms >= 0),
  PRIMARY KEY (run_id,variant),
  CHECK ((error IS NULL AND population_size IS NOT NULL AND converted_count IS NOT NULL AND not_converted_count IS NOT NULL AND converted_count + not_converted_count = population_size)
    OR (error IS NOT NULL AND population_size IS NULL AND converted_count IS NULL AND not_converted_count IS NULL))
);
