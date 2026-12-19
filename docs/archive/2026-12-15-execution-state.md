> [!WARNING]
> **SUPERSEDED (frozen 15 December 2026 snapshot, baseline `4e240b5`).** See [`docs/build/PROGRESS.md`](../build/PROGRESS.md) (`19 December 2026`, Worker `17b93699-a6f8-4107-99a3-f4cde6b82a12`) for current status. `0003_guest_grade_receipts` is live, `OPENMOCKTEST_QUESTION_ISSUES.json` is `[]`, visual baselines are approved, and `openmocktest.com`/`www` cutover (`INF-01` / `OMT-002`) is deferred per owner decision.

# OpenMockTest Execution State · 15 December 2026

Step 13 follow-up & RRB NTPC Graduate Hub — Local implementation & verification complete. Baseline `4e240b5`. **Release HELD (`BLOCKED` / `REQUIRES OWNER APPROVAL`).**

## Verification Snapshot (Post Final Edit)

| Gate | Command / Env | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` | `exit 0` |
| Lint | `npm run lint` | `exit 0` |
| Unit & Integration | `npm run test` (`127.0.0.1:51473` disposable Postgres) | `exit 0` (`27` files, `180` tests) |
| DB Integration Only | `npm run test:integration` (`127.0.0.1:51473` with `0003`) | `exit 0` (`1` file, `6` tests) |
| Production Build | `npm run build` (`NEXT_DIST_DIR='.next/review-grad'`) | `exit 0` (`44/44` static pages, `103 kB` shared JS) |
| Cloudflare Worker Build | `npm run cf:build` | `exit 0` (`.open-next/worker.js`) |
| Edge Browser E2E | `npm run test:e2e -- --config=... --workers=2` (`TEST_SUPABASE_URL=' '`) | `exit 0` (`30` passed incl. `rrb-ntpc-graduate.spec.ts`, `3` isolated-auth skipped) |
| Structural Parity | `npm run parity -- --config=... --workers=2` | `exit 0` (`4/4` passed: `home`, `exam-hub`, `attempt-cbt`, `result`) |
| Site UI Sweep | `npx playwright test tests/audit/site-ui.spec.ts --config=... --workers=3` | `exit 0` (`220/220` passed across `1440px`, `390px` & `360px` incl. `/rrb-ntpc-graduate/*`) |
| Visual Diff Gate | `npm run visual -- --config=... --workers=2` | `exit 1` (`exam-hub` `<= 1.64%` & `result` `<= 1.25%` passed; `home` failed on redesigned `hero` heights; `attempt-cbt` `stage2` failed at `3.03%` desktop + 3 mobile heights) |
| Dataset Audit | `node data/scripts/audit-ntpc.mjs` | `exit 0` (`162` papers, `16,200` records, `3` editorial flags) |
| Public Domain Check | `curl.exe` (`docs/review-2026-12-15/domains.log`) | Apex & `www` return `Index of /` (`200`); `*.workers.dev` serves app (`200`) |

## Operational Guardrails & Remaining Blockers
- Keep `.env` remote values untouched when testing locally: pass `$env:TEST_DATABASE_URL='postgres://postgres@127.0.0.1:51473/postgres'`, `$env:DATABASE_URL=$env:TEST_DATABASE_URL`, `$env:ADMIN_IMPORT_SECRET=''`, and `$env:TEST_SUPABASE_URL=' '`.
- Disposable local PostgreSQL (`127.0.0.1:51473`) was cleanly stopped and temporary `omt.review.config.ts` removed.
- **Unblockers before any release/commit:**
  1. `INF-01` — Fix authoritative DNS / Cloudflare Worker custom domain routing for `openmocktest.com` and `www.openmocktest.com`.
  2. `VIS-01` & `VIS-03` — Review `attempt-cbt` `stage2` (`3.03%`) and redesigned `home (hero)` height diff (`docs/build/DEVIATIONS.md`).
  3. Isolated Supabase Auth run for the 3 skipped E2E specs (`dashboard.spec.ts:16`, `practice.spec.ts:68`, `guest-to-google-sync.spec.ts:101`).
  4. Editorial adjudication of 3 UG questions in `OPENMOCKTEST_QUESTION_ISSUES.json`.
  5. Apply migration `0003_guest_grade_receipts.sql` before Worker deployment (`docs/DEPLOY.md`).

See [`OPENMOCKTEST_IMPROVEMENT_REPORT.md`](OPENMOCKTEST_IMPROVEMENT_REPORT.md) for full details and [`docs/review-2026-12-15/`](docs/review-2026-12-15/) for latest PNGs & logs.
