# Jurny — Experiment Evaluation

A technical take-home that evaluates **aggregate customer-conversion predictions** against observed human A/B results.

**[Open the live demo](https://jurny-experiment-evaluation.vercel.app)** — no login, Docker or API key required.

This is an independent prototype, not an official Jurny release. All examples are fictional and all simulation outputs are labeled mock. Access to Jurny's proprietary engine was not provided, so a replaceable deterministic API stub implements the simulation boundary. The ingestion, evaluation, persistence, reporting and benchmarking layers are functional.

## Review the product

1. Open **Simplified checkout** from Overview: actual A/B conversion is 12%/16%; predicted conversion is 13%/17%; mean absolute error is 1 percentage point.
2. Open **Benchmarks** to compare configurations on equivalent experiments and inspect November's fictional deterioration.
3. Download a CSV/JSON example, upload it, edit its preview name to avoid an intentional duplicate, and run an evaluation.
4. Export the report. Try the wrong-winner, bias, tie or failure/retry configurations.

The public demo is a shared fictional workspace. **Do not enter personal, confidential or real client data.** Existing reports remain readable when write/storage limits are reached. See [reviewer walkthrough](docs/REVIEWER.md) and [verified submission results](submission/VERIFICATION.md).

## Local launch

With Docker Desktop running, from this repository:

```sh
docker compose --profile app up --build -d
```

Open **http://127.0.0.1:3001** once healthy. Compose applies migrations, seeds fictional examples and starts the web app and continuous worker. No external accounts or credentials are required. Initial download/build time depends on your machine. Stop with `docker compose --profile app stop`; PostgreSQL data stays in its volume.

For an occupied port in PowerShell:

```powershell
$env:JURNY_PORT = '3020'
docker compose --profile app up --build -d
```

For development, use **Node.js 24**:

```powershell
npm ci
Copy-Item .env.example .env.local # first setup only; never overwrite existing settings
docker compose up -d db
npm run db:migrate
npm run demo:seed
npm run demo
```

The Windows helper `pwsh -File scripts/reviewer.ps1` performs these steps. The example database password is a disposable local Docker default, not a hosted credential. Real environment files are ignored by Git and deployment uploads.

## Core functionality

- Manual aggregate entry and CSV/JSON preview/import with count/rate/date validation, atomic saves and duplicate detection.
- Persisted asynchronous runs, per-arm results, bounded retries, explicit failures, lease recovery and reproducibility metadata.
- Actual/predicted conversion and non-conversion, signed and absolute errors, primary mean absolute conversion error, absolute/relative lift, winner agreement and observed human uncertainty.
- Historical cohorts, date filtering and configuration comparisons using shared immutable experiment versions and seeds.
- CSV/JSON/print reports, six fictional experiments, downloadable templates, prediction-only inputs excluded from validated benchmarks.
- The original detailed customer CSV workflow remains available at `/customer-data`.

## Architecture

Next.js 16, React 19 and TypeScript; PostgreSQL; node-postgres; Zod; csv-parse; native SVG charts. Official Jurny logo/icon and Instrument Sans are served locally with [asset provenance](public/brand/provenance.json).

```mermaid
flowchart LR
  Client[Manual / CSV / JSON] --> Ingest[Validate + persist experiment]
  Ingest --> Queue[(PostgreSQL durable run queue)]
  Queue --> Executor[Worker or bounded Vercel execution]
  Executor --> Provider[Replaceable SimulationProvider]
  Provider --> Stub[STUB: deterministic aggregate rates]
  Provider -. future .-> Real[Jurny proprietary API]
  Executor --> Evaluation[Deterministic evaluation engine]
  Evaluation --> Results[(Persisted outputs + metrics)]
  Results --> Reports[Reports / benchmarks / exports]
```

Provider requests use an explicit allowlist: descriptions, product/audience context, objective, identifiers and reproducibility settings. Actual human outcomes and arbitrary metadata are never serialized into provider requests. URLs are descriptive and are not fetched. Free-text descriptions must also be authored without outcome labels.

See [architecture and proposed API payloads](docs/ARCHITECTURE.md), [evaluation formulas and edge cases](docs/EVALUATION.md), [deployment and operations](docs/DEPLOYMENT.md) and [design documentation](DESIGN.md).

## Inputs and evaluation

Aggregate CSV has one experiment per row:

```csv
name,product_context,conversion_objective,variant_a_description,participants_a,conversions_a,variant_b_description,participants_b,conversions_b
Fictional checkout,Fictional store,Purchase within 7 days,Four-step checkout,1000,120,Two-step checkout,1000,160
```

[Examples and templates](samples/) are also downloadable in the app. Optional fields include context, audience, URLs and dates. JSON uses the documented nested contract. Both variants provide human counts, or both omit them for prediction-only use. Aggregate imports accept up to 100 records and 2 MB; the hosted request envelope is capped at 3 MB.

Actual conversion = conversions / participants. Per-arm absolute error = |predicted − actual|; primary MAE averages both arms. Errors are shown in percentage points, not classification accuracy. Benchmarks macro-average the latest completed validated results per experiment/configuration and rank only comparable shared versions/seeds. Human Wilson/Newcombe intervals do not establish model confidence. Deterioration alone does not prove drift or overfitting.

## Hosting and limits

The live app uses **Vercel Hobby + a dedicated Neon Free PostgreSQL database**, initialized only from fictional fixtures. Persistence is never replaced by in-memory storage. Both providers are locked to stub mode in the hosted demo.

Vercel executes one run using Next.js `after()`, with a 120-second function budget. PostgreSQL leases and arm outputs survive interruptions; polling an unfinished report resumes eligible work after the 90-second stale-lease threshold. `after()` itself is best-effort, not a durable delivery service. No unbounded worker loop, paid queue service or frequent cron is required. The Docker version retains its continuous worker.

Global database-backed demo budgets: 100 API writes/day, 3,000 API reads/hour, 200 experiments, 500 aggregate runs, 30 customer datasets, 300 customer runs, and 1,000 rows per hosted customer dataset. Quotas are shared, return clear errors and never delete existing results. Free-tier providers may pause service at their own limits. No paid plan, paid inference or automatic plan upgrade was configured.

## Verification

```sh
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
npm run scan:secrets
npm audit
npx playwright install chromium
npm run test:e2e
```

The default browser suite starts a fresh production web process on port 3010; the local database and worker must already be running. Set `APP_URL` to test an existing deployment. Browser artifacts are generated locally and ignored by Git; video recording is disabled.

API integration checks: `npm run test:aggregate`, `npm run test:integration` and `npm run test:recovery` (local web/worker running). Scripts that directly access PostgreSQL must use the same database as the tested app. They create fictional test records. The exact results and deployment smoke checks are recorded in [VERIFICATION.md](submission/VERIFICATION.md).

## Boundaries

The proposed HTTP adapter awaits Jurny's actual contract. The public demo has no accounts or tenant isolation; its shared data is unsuitable for real clients. Input validation, cross-origin write rejection, safe exports, response headers and persistent quotas provide proportionate prototype safeguards, not enterprise security certification. A production service would need authentication, authorization, retention, monitoring, stronger abuse controls and durable scheduled delivery independent of open browsers.

Benchmark aggregation is in application memory over persisted history; larger datasets require SQL aggregation/pagination. There is no persona generation, proprietary LLM, training, RAG, live customer experimentation or retraining. The locked lint plugins emit peer-range warnings with ESLint 10; the actual install, lint, types and production builds are verified.
