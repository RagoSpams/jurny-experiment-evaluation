# Deployment and operations

## Current deployment

- Public demo: **https://jurny-experiment-evaluation.vercel.app**
- Private source: **https://github.com/RagoSpams/jurny-experiment-evaluation**
- Hosting: Vercel **Hobby**, Next.js / Node.js **24**, region `iad1`.
- Persistence: dedicated **Neon Free** PostgreSQL, region `iad1`, pooled TLS connection.
- Both simulation adapters are locked to **stub**. No paid inference or queue is used.

The production alias is accessible without Vercel authentication. Individual preview/deployment URLs may remain protected by Vercel's normal preview protection. Share the public alias above with the CTO. All starting data was created from fictional repository fixtures in a new database; the local database was not copied.

## Vercel compatibility assessment

| Component                                         | Deployment treatment                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Frontend / Next.js API routes                     | Supported by the Next.js preset on Vercel                                                                     |
| PostgreSQL tables, snapshots, outputs and metrics | Retained in Neon; never placed in temporary memory or local disk                                              |
| Continuous Node worker                            | Retained for Docker; not launched on Vercel                                                                   |
| Interactive async simulation                      | Run-scoped `after()` callback, 120-second function budget, shared PostgreSQL claim/evaluation code            |
| Interrupted execution                             | Queued job/partial arm outputs persist; report polling resumes eligible work after the 90-second lease expiry |
| Migrations and fixture initialization             | Explicit operator commands; never run on every request/build                                                  |
| Binary assets                                     | Official logo/icon/font served from the repository                                                            |

`after()` is best-effort and not itself a durable queue delivery guarantee. Recovery requires a subsequent report request/poll after interruption. This is sufficient for the bounded mock demo. For autonomous production processing independent of visitors, use the retained worker or a durable scheduler/queue. The change does not alter the provider contract, metric calculations or persistence model.

## Reproduce a free deployment

1. Clone the private repository and run `npm ci` with Node.js 24.
2. Authenticate with `npx vercel login`. Select a **Hobby** scope. Do not select Pro, a paid trial, or any paid add-on.
3. Import/link the repository as a Next.js project. Set Node.js to **24.x**. `vercel.json` selects `iad1` and the public-demo environment flags.
4. Add a **Neon Free** integration in `iad1`, with optional Neon auth disabled. Connect its pooled `DATABASE_URL` to the production environment. A direct TLS connection can be used for migrations when required by the database provider; the current tracked SQL migrations work through this integration's pooled connection.
5. Pull production variables into an ignored file, without printing its contents:

```sh
npx vercel env pull .env.production.local --environment production
node --env-file=.env.production.local --import tsx scripts/migrate.ts
```

6. Initialize the dedicated fictional database in PowerShell:

```powershell
$env:SIMULATION_PROVIDER = 'stub'
$env:BLACKBOX_MODE = 'stub'
$env:DEMO_MODE = 'true'
node --env-file=.env.production.local --import tsx scripts/prepare-hosted.ts
```

7. Deploy: `npx vercel deploy --prod`. Share the production alias after the smoke checks below. The production deployment can be published through the authenticated CLI independently of GitHub integration. Automatic Git deployments are currently not connected: the Vercel GitHub app lacks access to this private repository. To enable them, install/configure Vercel at https://github.com/settings/installations, select `jurny-experiment-evaluation`, then run `npx vercel git connect https://github.com/RagoSpams/jurny-experiment-evaluation.git --yes`. This is optional for the live demo; CLI deployments work. Do not deploy schema-dependent changes before applying their additive migrations.

Vercel's local project link and pulled environment files are ignored. They must never be committed. Changing the environment requires a new deployment. Build output and videos are excluded from submission/deployment artifacts.

## Hosted safeguards

The app is intentionally anonymous and shared. Use **fictional data only**, with no personal or client information. This rule is visible in the app and README; text validation cannot prove that an arbitrary description is fictional. No visitor identifiers or tracking data are collected by application code.

The hosted proxy refuses non-stub provider settings and cross-site writes on every API, including the retained customer endpoints. Requests are capped at 3 MB; aggregate files remain capped at 2 MB. Content security headers prevent framing and MIME sniffing; API responses are not cached publicly; search engines are told not to index the prototype.

PostgreSQL counters enforce a global 100 API writes per UTC day and 3,000 API reads per UTC hour. Atomic upserts prevent concurrent requests from exceeding these budgets. No IP-based in-memory limiter is relied on. Transactions serialize the capacity check and insert: 200 experiments, 500 aggregate runs, 30 customer datasets and 300 customer runs. Hosted customer datasets allow at most 1,000 rows. Quota failures return clear 429 responses; existing records are not deleted. HTTP 413 identifies oversized hosted requests.

Each Vercel process uses a small PostgreSQL connection pool, verified TLS, connection/query/idle timeouts and bounded provider attempts. Variant URLs are never fetched. Credentials remain server-side, and raw provider/SQL error messages are not returned to clients. CSV strings are neutralized against spreadsheet formula injection.

Do not upgrade either free plan or enable paid services without explicit approval. Free tiers can throttle/pause at their included limits; that interruption is preferable to a paid upgrade. Resource limits reduce application usage but are not a guarantee against platform-level traffic exhaustion. Vercel Hobby is intended for personal/noncommercial projects; this deployment is the candidate's independent take-home prototype.

## Verification and maintenance

Use `APP_URL` to run Playwright against the public alias:

```powershell
$env:APP_URL = 'https://jurny-experiment-evaluation.vercel.app'
npm run test:e2e
```

The suite creates a few explicitly named fictional experiments. Remove only the returned test UUIDs with `scripts/clean-test-fixtures.ts` against the same database; the helper refuses source demo and unrelated records. Do not run quota fault injection against a hosted database; its script enforces a loopback database hostname.

Integration scripts that directly manipulate lease state need the matching database:

```powershell
node --env-file=.env.production.local --import tsx scripts/evaluation-smoke.ts
```

Reopen a completed report after a redeployment to verify exact metrics/outputs persist. Check anonymous access, local brand assets, create/import/run/retry/export, and browser console health. The [verification report](../submission/VERIFICATION.md) records actual outcomes.

There is no automatic reset or destructive cleanup job. The database can be retained for reviewer access, or the project paused/deleted manually after the interview. For real-client production use, add authentication, tenant authorization, retention controls, stronger abuse protection, monitoring and durable unattended job delivery.

## Hosting references

- [Vercel function limits](https://vercel.com/docs/functions/limitations)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)
- [Marketplace PostgreSQL integrations](https://vercel.com/docs/marketplace-storage)
- [Next.js after and its durability limits](https://nextjs.org/docs/app/api-reference/functions/after)
- [Neon Free plan](https://neon.com/pricing)

Plan selection was verified through the authenticated CLI during deployment; provider offerings can change.
