# Reviewer launch and two-minute walkthrough

## Live demo

Open **https://jurny-experiment-evaluation.vercel.app**. No account, Docker or API key is required. Use fictional data only: this is a public shared take-home workspace with resource caps.

## Local launch

Docker Desktop running, from this repository:

```powershell
docker compose --profile app up --build -d
```

Open http://127.0.0.1:3001 once the web container is healthy. If this workspace already has its developer server there, use `JURNY_PORT=3020` (PowerShell: `$env:JURNY_PORT='3020'`) before Compose and open http://127.0.0.1:3020. No API keys, account or paid services are needed. Migrations and fictional fixtures are prepared automatically. The initial download/build is network-dependent.

For Node development, `pwsh -File scripts/reviewer.ps1` installs the lockfile, starts the database, migrates, seeds, and runs web/worker together. Node.js 24 and Docker Desktop are prerequisites.

## Two-minute reviewer path

| Time      | Action                                                       | What it demonstrates                                                                  |
| --------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| 0:00–0:20 | Open Overview and the example report                         | Clear assignment interpretation, local official identity, explicit mock provenance    |
| 0:20–0:45 | Inspect Simplified checkout                                  | Actual A/B 12%/16%, predicted 13%/17%, 1 pp MAE, 4 pp lift and relative lift formulas |
| 0:45–1:05 | Expand “Run another evaluation or choose evaluation history” | Replaceable configurations, seed, persisted run history, errors/retry fixtures        |
| 1:05–1:25 | Open Benchmarks; filter November 2026                        | MAE deterioration, signed bias, date filtering and honest common-coverage limits      |
| 1:25–1:45 | Download example CSV/JSON; upload or create an experiment    | Preview before save, count validation, aggregate ingestion and queued simulation      |
| 1:45–2:00 | Export a CSV or JSON report                                  | Ground-truth rates, model configuration and reproducibility metadata                  |

## Fixture guide

- Six experiments cover checkout, shipping, pricing, onboarding and product CTAs; dates span September–November 2026.
- Mock baseline is deliberately close on historical examples but overpredicts the November pricing cohort. This demonstrates temporal monitoring, not measured model drift.
- Mock candidate covers four of the six experiments. Ranking uses those four shared versions/seeds and discloses full 6-versus-4 coverage.
- Select Overprediction, Underprediction, Wrong-winner or Tied-results fixtures to inspect those metrics.
- On the November pricing report, choose the seeded Failure then retry run and click **Retry failed variants**. Initial failure is intentional; the linked retry succeeds deterministically. Completed parent arms are preserved when present.
- The Transient-error configuration succeeds after a bounded automatic retry. Timeout and Failure fixtures exercise terminal failures.
- Uncheck **Human results available** when creating an experiment to inspect prediction-only reporting. Its output is excluded from validated benchmarks.

Example uploads have the same names as the seeded experiments. Identical records are deliberately rejected. Edit an imported name in preview to create an intentional fictional copy, or upload your own experiment.

## Evidence

See [final verification report](../submission/VERIFICATION.md) and [screenshots](../submission/screenshots/). Test and build artifacts are generated locally and excluded from the repository. No demo video is required.

## What is intentionally absent

No proprietary persona generation, one-LLM-per-person architecture, training, RAG, browser-agent engine, real-customer experiment deployment, billing or model retraining. The HTTP adapter is an example contract awaiting the real service specification.
