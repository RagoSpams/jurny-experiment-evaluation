-- Global demo budgets contain no IP addresses or other visitor identifiers.
CREATE TABLE IF NOT EXISTS demo_usage (
 bucket text PRIMARY KEY,
 used integer NOT NULL CHECK (used > 0)
);
