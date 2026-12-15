# Branch Consolidation Report — OpenMockTest

Date: 15 December 2026 · Repository: https://github.com/FoXDev-404/openmocktest
Scope decision (owner, this session): commit the dirty worktree locally, integrate into
local `main`, originally with no push (`AGENTS.md` “Never `git push`” + release HELD); the
owner subsequently explicitly requested a push on 15 December 2026, so local `main` was
pushed normally (non-force) to `origin/main` (`48f6ae7` → `fee45ad`).

## Branch comparison (after `git fetch --all --prune`, exit 0)

History is **strictly linear — zero divergence, zero merge conflicts**:

```
origin/main 48f6ae7 (step 12a) ─14─> main ca65adb (step 12)
  ─2─> codex/cloudflare-deploy 3b39504 → c8a39b8
  ─19─> codex/ntpc-preview bac57f1 → … → 4e240b5
  ─1─> CONSOLIDATED main 4c89077 (former dirty worktree)
```

| Branch | Local HEAD | Origin | Ahead/behind vs origin | vs local `main` (pre-consolidation `ca65adb`) |
|---|---|---|---|---|
| `main` | `ca65adb` → now `4c89077` | `48f6ae7` | was ahead 14; now ahead 36 | — |
| `codex/cloudflare-deploy` | `c8a39b8` | `3b39504` | ahead 1 | ahead 2, behind 0 |
| `codex/ntpc-preview` | `4e240b5` | `bac57f1` | ahead 2 | ahead 21, behind 0 |

No other local/remote branches exist. Merge-base of every pair is the older branch tip
itself (`git merge-base --is-ancestor` exit 0), verified locally and by two parallel
read-only subagent analyses.

## Feature matrix — retained from each branch

| Source | Features retained in consolidated `main` (`4c89077`) | How |
|---|---|---|
| `main` (`ca65adb`, steps ≤12) | Home port, hubs/listings/SEO/legal, dashboard, result analysis/scorecard, CBT, auth (Supabase PKCE), grading engine, importer baseline | Ancestor of everything; fast-forwarded, nothing rewritten |
| `codex/cloudflare-deploy` (`3b39504`, `c8a39b8`) | Hyperdrive binding + `getDb()` preference + dev gating; CEN 06/2025 Graduate dataset integration, migration `0002` (language column, `numeric(12,10)` penalties), dataset adapter/importer lineage | Already ancestors of `ntpc-preview`; carried by fast-forward. Verified: no unique file/feature exists only on this branch |
| `codex/ntpc-preview` (19 commits) | Enriched Graduate edition (48 papers/4,800 Qs/12 images) + Undergraduate CEN 06/2024 (114 papers/11,400 Qs); Workers KV `PUBLIC_PAPERS` paper serving + cache invalidation; Mumbai placement; Hyperdrive; chapter drills/chips; CBT usability; logo/favicon/og-image; security headers; QA remediation + KV caching; `/instagram/` redirect; Step-13 baseline | Ancestor chain fast-forwarded into `main` |
| Dirty worktree (131 entries, was on **no** branch) | Canonical `/rrb-ntpc-graduate/*` + `/rrb-ntpc-undergraduate/*` tracks (`{pyq\|mock-test}/{slug}/attempt/`), legacy 308 redirects; home study redesign + System/Light/Dark themes; Revision Notebook (`/revision/`, migration `0003` guest receipts); PYQ progress, question-report, review bookmarks; rewritten canonical E2E (`hub.spec.ts`, `qa-fixes.spec.ts`); dead legacy hub-widget removal; reports/review logs | Committed as `4c89077` (189 files, +13,025/−2,517) then fast-forwarded into `main` |

## Conflicts resolved

- **Git conflicts: none.** Linear history; integration was a pure fast-forward
  (`ca65adb → … → 4e240b5 → 4c89077`).
- **Semantic decisions (documented in `docs/build/DEVIATIONS.md`):**
  - Legacy `/rrb-ntpc/` hub (`Ntpc.tsx` + Diagnostic/Calculator/Pattern/Syllabus/Notification/Faq)
    deleted as unreachable; canonical track pages supersede it.
  - `exam-hub` parity/visual retired (not retargeted) — old mockup vs no-mockup canonical hub;
    `built: false` retained in `design/parity-map.json`.
  - Home/result parity ignore lists updated for the NTPC card split + canonical `/pyq/` hrefs.
  - Audit baseline regenerated: only the 3 issue `route` strings changed to canonical URLs
    (same IDs/severities/questions).

## Dataset integrity (fresh, this session)

- `npm run import:dry` exit `0` — Graduate preflight: 48 papers, 4,800 questions,
  12 image assets, penalties `0.3333333333`, no DB writes.
- `npx tsx data/scripts/audit-ntpc.mjs` exit `0` —
  `{"papers":162,"records":16200,"images":12,"matched":2066,"solved":32,"issues":3}`
  (Graduate 48 + Undergraduate 114 papers; 3 known P1 editorial findings, routes canonical).
- Inherited upstream deletion (already in `ntpc-preview`, carried by ff): old SSC GD seed
  `data/datasets/ssc-gd-full-set-1.json` (replaced for tests by `tests/fixtures/valid-dataset.json`)
  and the first-generation `…-With-Explanations` dataset folder (428 files; replaced by the
  manually-reviewed → enriched editions, 12 PNGs survive byte-identical). No code routes broke.

## Duplicates removed

Consolidation commit `4c89077` deletes the unreachable legacy hub widgets
(`Calculator/Diagnostic/Faq/Notification/Ntpc/Pattern/Syllabus`), `tests/support/hub-fixture.ts`,
the dead `rrb-ntpc` branch/schema in `CatalogPages.tsx`; superseded dataset generations were
already removed upstream on `codex/ntpc-preview`. No duplicate routes/configs remain between branches.

## Test & build results (fresh, on consolidated `main`, guardrail env)

| Check | Result |
|---|---|
| `npm run typecheck` | exit `0` |
| `npm run lint` | exit `0` (no warnings) |
| `npx vitest run tests/unit` | exit `0` — 27 files, 178 tests |
| `npm run import:dry` | exit `0` (48 papers / 4,800 Qs / 12 assets) |
| `npx tsx data/scripts/audit-ntpc.mjs` | exit `0` (162 / 16,200 / 12, 3 known issues) |
| DB-less `npm run build` (`DATABASE_URL=''`) | exit `0` |
| DB-less `npm run parity` (earlier today, identical tree) | exit `0` — 3 passed, `exam-hub` skipped |
| DB-less visual `result` | passed; `home` exit `1` on logged hero/`exams` deltas (see DEVIATIONS) |
| Integration / DB-backed E2E / `site-ui` | **NOT run** — disposable Postgres `127.0.0.1:51473` stopped, no local PG binary |

## Final SHA

- Code consolidation commit: `4c89077af819b60b05504eb014e30b5e8d8d04af` (local `main` + `backup/worktree-2026-12-15`)
- Docs/report commits: `c87b9a7`, `fee45ad`; pushed to `origin/main` on owner request (15 Dec 2026)
- Remote `main` head after push: `fee45ad` (previously `48f6ae7`)

## Backup refs & rollback (all local)

```
backup/main-pre-consolidation-2026-12-15              ca65adb
backup/cloudflare-deploy-pre-consolidation-2026-12-15 c8a39b8
backup/ntpc-preview-pre-consolidation-2026-12-15      4e240b5
backup/worktree-2026-12-15                            4c89077 (== consolidated main)
```

Rollback local `main` to any pre-consolidation state (original branches and remotes untouched):

```powershell
git checkout main
git reset --hard backup/main-pre-consolidation-2026-12-15   # or …/ntpc-preview-…, …/cloudflare-deploy-…
```

Published to `origin/main` at the owner's explicit request on 15 December 2026 (`fee45ad`).

## Remaining issues

1. **Pushed on owner request** — `origin/main` now matches local `main` (`fee45ad`); the
   original `codex/*` remote branches were left untouched.
2. DB-backed gates pending a disposable Postgres (integration, DB-backed E2E, production-parity data).
3. Visual gate exit `1`: pre-existing `attempt-cbt stage2` 3.03% + home hero/`exams` height deltas (logged in DEVIATIONS).
4. Upstream flags carried forward: SSC GD seed JSON deleted (fixtures cover tests); stale
   `extract-fixtures.ts` references in `README.md`/`PROGRESS.md`; 3 P1 audit findings await editorial adjudication.
5. Custom domains still serve directory listings (pre-existing, unrelated to branches).
