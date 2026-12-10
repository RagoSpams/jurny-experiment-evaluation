# Final submission verification

The application is feature-complete and deployed at **https://jurny-experiment-evaluation.vercel.app** without a login, API credentials or Docker. The source repository is private: **https://github.com/RagoSpams/jurny-experiment-evaluation**.

## Deployment and preservation

Vercel Hobby runs Next.js / Node.js 24 in iad1. A separate Neon Free PostgreSQL database was created in the same region. All four migrations ran successfully on the initially empty hosted database. Only fictional source fixtures were loaded; no local client data was exported.

PostgreSQL retains experiments, immutable snapshots, run history, per-arm outputs and evaluated metrics. The original Docker worker is retained. Vercel executes run-scoped bounded callbacks after responses and uses the same leases, retries, deterministic evaluation and recovery code. Report polling resumes interrupted work after a stale lease. This preserves the core interactive workflow; unattended processing independent of visitors remains a production extension.

## Final code quality and security review

Reviewed ingestion, every API mutation, SQL persistence, providers, execution, reporting and exports. Corrections include cross-site write rejection across retained APIs, explicit verified PostgreSQL TLS, small serverless pools/timeouts, redacted infrastructure errors, no-store API responses and security headers. Human outcomes remain excluded from provider requests; URLs are not fetched; untrusted values are parameterized in SQL and escaped by React/CSV output.

Hosted settings enforce mock providers, global PostgreSQL-backed request budgets and transactional storage caps. The public app is a fictional shared workspace with no accounts. It must not receive personal/confidential data. Semantic fictionality cannot be established by form validation; no real data was seeded.

Real environment files, Vercel links/tokens, dependencies, build output, raw test reports, recordings, old design-generation output and machine-specific reports are excluded from Git and deployment uploads. Commit identity uses a GitHub no-reply address. Source/submission files were scanned for supported token/private-key patterns, cloud database credentials and local user paths. The local Docker example password is explicitly a disposable default, not a hosted credential. Pattern scanning is not a security certification.

## Executed checks

| Check                                                     | Result                                                                                                                                                                                                 |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit/formula/provider/security tests                      | **34 passed, 0 failed/skipped/cancelled**                                                                                                                                                              |
| Production Playwright suite against the live public alias | **6 passed, 0 failed/skipped/flaky**, 25.4 seconds                                                                                                                                                     |
| Aggregate hosted integration                              | Passed validation, preview, duplicates, concurrent run/retry idempotency, request conflicts, 1 pp formula, export, failed/successful retry, persisted-arm lease recovery and prediction-only exclusion |
| Retained customer workflow hosted integration             | Passed real database upload/preview, denominators, partial/failure behavior, exports, demo idempotence and invalid input                                                                               |
| Retained customer lease recovery on hosted DB             | Passed expired-lease reclaim, preserved A result/latency, completed B and exactly two persisted outputs                                                                                                |
| Concurrent demo quota / capacity fault injection          | Passed locally: exactly one of two competing final-budget writes admitted; excess capacity rejected; fixture counter restored                                                                          |
| Anonymous access                                          | Public alias and API return 200 without cookies, credentials or bypass tokens                                                                                                                          |
| Production console inspection                             | 0 errors, 0 warnings, 0 uncaught page errors across all primary routes and retained customer workflow                                                                                                  |
| Responsive layouts                                        | 390 px and 900 px browser assertions; desktop screenshot inspection                                                                                                                                    |
| TypeScript, ESLint, Prettier                              | Passed                                                                                                                                                                                                 |
| Production build                                          | Passed locally and on Vercel                                                                                                                                                                           |
| Dependency audit                                          | 0 vulnerabilities in the captured audit                                                                                                                                                                |
| Secret/path pattern scan                                  | Passed; no supported matches in submission files                                                                                                                                                       |

The final source deployment and post-redeployment persistence check are recorded below after completion. Generated raw browser JSON/build logs remain local because they contain machine paths; repeatable commands are in README and deployment documentation.

## Reviewer assets and operations

- [README and local Docker instructions](../README.md)
- [Architecture and proposed API contract](../docs/ARCHITECTURE.md)
- [Evaluation methodology](../docs/EVALUATION.md)
- [Deployment instructions, resource budgets and recovery semantics](../docs/DEPLOYMENT.md)
- [Two-minute reviewer path](../docs/REVIEWER.md)
- [Final screenshots](screenshots/)
- [Fictional samples/templates](../samples/)

No demo video is required or included. No paid plan, automatic upgrade, external inference service or paid queue was configured. The repository remains private. Limits may pause public usage, and free-tier cold starts are possible.

The simulation engine is explicitly stubbed because Jurny's real service was not supplied. This evaluates aggregate conversion behavior, not individual classification accuracy. Actual/predicted rates, MAE, lift, uncertainty and history remain fully functional. Authentication/tenant isolation, real API integration, long-running unattended delivery and enterprise abuse/operational controls remain beyond this independent technical take-home.
