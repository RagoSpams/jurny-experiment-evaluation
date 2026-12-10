# Architecture and integration contract

## Implemented boundary

```mermaid
flowchart LR
 Client[Client] --> Ingestion[Manual / CSV / JSON validation]
 Ingestion --> Backend[Next.js backend]
 Backend --> Experiments[(Immutable experiment records)]
 Backend --> Queue[(Durable run queue)]
 Queue --> Worker[Worker: lease + bounded retries]
 Worker --> Interface[SimulationProvider interface]
 Interface --> Stub[STUB: deterministic aggregate response]
 Interface -. replaceable .-> Real[Future proprietary API]
 Worker --> Eval[IMPLEMENTED: deterministic evaluation]
 Eval --> Results[(Outputs + versioned metrics)]
 Results --> Reporting[Reports / benchmark aggregation / CSV / JSON / print]
 Experiments --> Reporting
```

The web process and worker share PostgreSQL. On Vercel, bounded serverless execution replaces the continuous worker loop while retaining the same job claim, output and evaluation code. There are no per-person LLM calls and no persona-generation service. The retained customer-level workflow uses its original tables and adapter; it is a secondary compatibility path, not the primary benchmark architecture.

## Modules

| Concern                                  | Implementation                                                   |
| ---------------------------------------- | ---------------------------------------------------------------- |
| Aggregate input schema/import            | `src/evaluation/schema.ts`                                       |
| Immutable experiment/run persistence     | `src/evaluation/repository.ts`                                   |
| Rate-native provider interface/stub/HTTP | `src/evaluation/providers.ts`                                    |
| Configurations exposed to UI             | `src/evaluation/providers-catalog.ts`                            |
| Worker integration                       | `src/evaluation/worker.ts`, `scripts/worker.ts`                  |
| Deterministic evaluation                 | `src/evaluation/metrics.ts`                                      |
| Coverage and temporal aggregation        | `src/evaluation/benchmarks.ts`                                   |
| Public routes                            | `src/app/api/experiments`, `evaluations`, `platform`, `examples` |
| Frontend                                 | `src/components/platform`                                        |

## Persistence

`experiments` stores a validated immutable body, version, content fingerprint, source and analysis date. Its fingerprint ignores non-material freeform metadata so the same experiment cannot be reimported merely by changing metadata. Import batches commit atomically or roll back entirely.

`evaluation_runs` stores experiment snapshot, configuration, seed, integration-provider version, execution status/timestamps, request key, retry parent and methodology-tagged metric JSON. `evaluation_outputs` stores one aggregate response or structured error per run/arm, attempts, latency and reuse lineage.

Request keys are unique: replaying the same intent returns its run, while a key reused for a different experiment/configuration/seed returns conflict. A retry parent has one linked child; repeated retry requests return the same child. Successful parent arms are reused with explicit provenance. A completed evaluation cannot be retried as a failed request; use a new run to compare it.

PostgreSQL `FOR UPDATE SKIP LOCKED` claims queued/abandoned work. Lease identity guards writes; a 15-second heartbeat renews ownership. An abandoned lease becomes available after 90 seconds. Primary keys prevent duplicate outputs and saved arms are skipped on recovery. Infrastructure failures remain resumable. Clients receive explicit DTOs that omit internal lease and request-key columns.

## Proposed rate-native contract

**This contract is an integration proposal, not Jurny's unpublished production API.** A provider may internally aggregate a synthetic population however it chooses. This application sends one request per variant, not one request per persona.

```json
{
  "request_id": "a0000000-0000-4000-8000-000000000002:A",
  "run_id": "a0000000-0000-4000-8000-000000000002",
  "experiment_id": "a0000000-0000-4000-8000-000000000001",
  "experiment_version": 1,
  "variant_id": "A",
  "variant_description": "Original four-step checkout with optional account creation.",
  "variant_url": null,
  "product_context": "Fictional online store considering a checkout change.",
  "audience": "First-time and returning customers across mobile and desktop.",
  "conversion_objective": "Completed purchase within 7 days",
  "configuration_id": "reference-v1",
  "seed": 42,
  "fixture_key": "checkout",
  "retry_of": null
}
```

```json
{
  "run_id": "a0000000-0000-4000-8000-000000000002",
  "variant_id": "A",
  "configuration_id": "reference-v1",
  "predicted_rate": 0.13,
  "non_conversion_rate": 0.87,
  "status": "completed",
  "provider_version": "aggregate-stub-v1",
  "metadata": { "mock": true, "fixture": "checkout" }
}
```

An optional positive integer `simulated_population_size` can be returned. It is not required, no synthetic counts are invented from it, and it is not used to establish confidence about humans.

Rates are finite decimals in [0,1]; conversion and non-conversion must sum to one. Echoed run/arm/configuration identifiers must match the request. Unknown request/response fields are rejected by the contract. `fixture_key` and retry lineage are optional-integration assumptions used for deterministic demonstration behavior; adapt them to the real service as needed.

The HTTP adapter POSTs JSON with a stable `Idempotency-Key`, optional server-only bearer token, five-second timeout and no more than three attempts. Network/timeouts/429/5xx retry; malformed responses and permanent failures do not. Errors expose a safe code/message/retryability, never credentials or raw provider bodies. Provider interface and evaluation engine are separately testable.

### Ground-truth isolation

`buildProviderRequest` constructs a fresh explicit allowlist. It never serializes the experiment object, raw metadata or either arm's `actual` object. Human counts, rates, observed winner and customer response labels are absent. Strict provider validation rejects accidental extra fields. Unit tests poison experiment outcomes and intercept HTTP payloads to verify isolation. Users must still keep outcome labels out of the descriptive prose they choose to submit; code cannot prove semantic content is outcome-free.

## Mock behavior

The stub has independent fixed prediction fixtures for checkout, shipping, pricing, onboarding and CTA experiments, plus deterministic hashing of permitted descriptions/context/seed for generic inputs. It never reads the database or human outcomes. Demonstration human counts are defined separately in `fixtures.ts`.

Mock configurations apply documented independent fixture behavior: baseline, candidate, positive bias, negative bias, reversed arm predictions, tie, timeout, permanent failure, transient first-attempt failure, and initial-run failure that recovers on linked retry. The stub represents aggregate rates directly. Its numbers are integration fixtures, not measured Jurny model performance.

## Trade-offs

- JSONB snapshots keep the prototype simple and preserve exact evaluation context; ingestion is strictly validated before writes.
- Benchmark aggregation is deterministic application code over the local evaluation history. A larger hosted service would add server-side pagination/aggregation and tenant-scoped access.
- URL inputs are validated/descriptive and never fetched, avoiding an unnecessary browser/SSRF subsystem.
- Official logo/icon/font are local and provenance-recorded; no remote brand or font service is needed at runtime.
- The public fictional demo uses Vercel Hobby and Neon Free, with no login and persistent quotas. It is a shared workspace, not a tenant-isolated client service. See [Deployment](DEPLOYMENT.md) for limits and recovery semantics.
- Integration versions and returned engine versions are recorded. A different real provider implementation should use a new adapter/configuration version; changing a remote model can invalidate reproducibility even if a seed is supplied.

## Serverless execution

`src/lib/execution.ts` schedules a run-scoped worker call with Next.js `after()` after the response. Primary and retained customer run endpoints use a 120-second maximum duration. Each executor claims only the requested queued/abandoned run; concurrent requests cannot claim an active lease. Polling the report reschedules unfinished work; PostgreSQL output primary keys and lease guards prevent duplicate persisted results. `after()` is best-effort: if no request is active after an interrupted invocation, recovery waits until the report is opened/polled again. This is appropriate for a small interactive demo; a production service should add durable delivery. The Docker worker continues draining the same queue independently.

`src/proxy.ts` rejects cross-site writes across primary and retained APIs, enforces stub-only hosting and reserves PostgreSQL-backed read/write budgets. `src/lib/demo-limits.ts` serializes capacity checks with inserts and stores no visitor identifiers. Data and queue state always remain in PostgreSQL.
