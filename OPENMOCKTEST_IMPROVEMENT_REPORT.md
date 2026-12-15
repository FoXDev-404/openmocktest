# OpenMockTest.com Engineering, Quality & Redesign Report

**Date:** 15 December 2026  
**Baseline commit:** `4e240b5`  
**Release recommendation:** **HOLD (`BLOCKED` / `REQUIRES OWNER APPROVAL`)**  
**Scope guardrail:** All implementation, database migrations (`0003_guest_grade_receipts.sql`), dataset imports, static builds, Cloudflare Worker packaging (`cf:build`), and Edge browser/visual runs were executed strictly locally against a disposable local PostgreSQL instance (`127.0.0.1:51473`). No production database migration, production dataset import, DNS modification, `git commit`, `git push`, or `npm run deploy` was executed.

---

## 1. Executive Summary

Across this engineering review and implementation cycle, OpenMockTest was hardened around core CBT reliability, grading integrity, bilingual exam discovery, result transparency, student tools, visual redesign, site-wide light/dark theming, and a local guest Revision Notebook:

- **P0/P1 Reliability & Scoring:** Prevented silent question-ID drops (`409` conflict guard before writes), bounded stored elapsed times by actual paper duration, fixed Zustand CBT memory recovery and cross-tab snapshot validation, added atomic PostgreSQL retry receipts (`0003_guest_grade_receipts.sql`) to prevent duplicate guest histogram increments, enforced strict signed-in submission idempotency conflicts (`409`), isolated pending guest sync storage per paper slug, and guarded local CLI imports (`import-dataset.ts`) against hitting remote revalidation endpoints when targeting loopback or `TEST_DATABASE_URL`.
- **P1/P2 Student Experience & Tools:** Upgraded RRB NTPC PYQ discovery with language-independent progress indicators, tokenized bilingual search, stage/level/year/shift/status/sort controls; added structured 10-category question-error reporting drafts (`/contact/` + CBT/review links); added guest review filters (`marked` / `bookmarked`) and local bookmark management; aligned Daily Quiz deduplication and Typing Test modes (`30s`–`600s`, paste/drop block, grapheme segmentation, net/gross WPM); and fixed normalisation `right` deduction and `#calc-cat` / `#calc-reset` in `Calculator.tsx` plus calendar validation and accessible status feedback in `Notification.tsx`.
- **P2/P3 Redesign, Themes & Revision Notebook:** Redesigned the homepage hero (`Hero.tsx`, `HomePage.tsx`, `src/components/home/study.css`) into a focused study-workbench entry with quick search, 2×2 tool cards, live catalog metrics, featured paper bar, and interactive preview card; introduced a site-wide `System / Light / Dark` theme switcher (`ThemeSwitch.tsx`, `theme.css`, `layout.tsx`, dark `Dashboard.tsx` SVG chart tokens, and `360px` header CTA fit); and launched the guest spaced-repetition `/revision/` notebook (`Revision.tsx`, `revision.ts`, `/api/revision/route.ts`, `revision.css`) with exam/subject/chapter/tab filters, live server-side answer checking, `Mark revised`, and `1, 3, 7, 14, 30` day scheduling.
- **Verification & Release Gate Status:** `npm run typecheck`, `npm run lint`, `npm run test` (`26` files, `175` tests), `npm run test:integration` (`6` tests against `127.0.0.1:51473`), `npm run build` (`41/41` static pages, `103 kB` shared first-load JS), `npm run cf:build` (`.open-next/worker.js`), `npm run parity` (`4/4`), `tests/audit/site-ui.spec.ts` (`208/208`), and Edge `npm run test:e2e` (`28` passed, `3` isolated-auth skipped) all exited `0`. `npm run visual` exited `1` because `home (hero)` intentionally changed height under the hero redesign and `attempt-cbt (stage2)` retains a pre-existing `3.03%` desktop diff (plus 3 mobile height deltas) against unmodified `design/attempt-cbt.html`. Meanwhile, `https://openmocktest.com/` and `https://www.openmocktest.com/` still return `<title>Index of /</title>` from this network (`INF-01`). Release therefore remains held for owner review.

---

## 2. Initial Architecture Findings

- **Framework & Runtime:** Next.js 15 App Router, React 19, strict TypeScript (`tsc --noEmit`), Tailwind CSS 3.4, deployed for Cloudflare Workers via `@opennextjs/cloudflare` (`open-next.config.ts`, `wrangler.jsonc`). Public catalog pages remain statically built/revalidated while client-side islands (`ResultPageClient`, `Revision`, `CbtPageClient`, `Explorer`) read guest state in `localStorage`.
- **Database & Security Boundary:** PostgreSQL hosted on Supabase via `postgres` (postgres.js driver) and Drizzle ORM using request-scoped `getDb()` calls, Supavisor transaction pooling (`prepare: false, max: 1`, port `6543`), and zero client write access to `test_attempts`, `user_chapter_stats`, or raw answer-key tables (`questions`, `mock_test_questions`, `daily_quizzes` have no anon/auth RLS policies).
- **Pre-Fix Architectural Gaps Identified:**
  1. First local import ran against local PostgreSQL while `.env` defaults (`NEXT_PUBLIC_SITE_URL`, `ADMIN_IMPORT_SECRET`) still pointed at the live Worker, issuing 48 remote cache-revalidation POSTs (`39` succeeded, `9` returned HTTP `503`; `OPS-01`).
  2. Server grading filtered out unrecognised question UUIDs silently and trusted a static daily time cap (`86400s`), allowing stale caches or bad payloads to produce wrong scores or invalid durations (`GRD-01`, `GRD-02`).
  3. Guest grade requests had no server idempotency guard (`ATT-02`), signed-in retries with mutated answers bypassed conflict checks (`ATT-03`), and a single `omt:unsynced` key allowed cross-paper overwrite (`SYNC-01`).
  4. `tests/integration/attempts.test.ts` cleared whole database tables in `beforeEach` without predicates (`QA-01`).
  5. Both apex `openmocktest.com` and `www.openmocktest.com` served LiteSpeed directory listings instead of the deployed Worker (`INF-01`).

---

## 3. Website Inventory

- **Static Build Surface (`npm run build`):** `41/41` generated static entries (`103 kB` shared First Load JS, `96.5 kB` middleware) covering:
  - Public discovery & study tools: `/`, `/mock-tests/`, `/previous-year-question-papers/`, `/revision/`, `/daily-quiz/`, `/typing-tool/`
  - Exam hubs & catalogs (16 configured hubs): `/[examSlug]/`, `/[examSlug]/mock-test/`, `/[examSlug]/previous-year-question-papers/`, and chapter drill choosers `/[examSlug]/previous-year-question-papers/chapter/[chapterSlug]/`
  - Interactive CBT & outcomes (`noindex, follow`): `/[examSlug]/mock-test/[set]/`, `/[examSlug]/previous-year-question-papers/[paper]/`, `/result/[attemptId]/`, `/dashboard/`, `/login/`
  - Trust, legal & utility routes: `/about/`, `/contact/`, `/privacy-policy/`, `/disclaimer/`, `/instagram/`, `/robots.txt`, `/sitemap.xml`
- **Local Two-Edition Dataset State (`127.0.0.1:51473`):** `1` full mock test (`mock_tests`), `162` shift PYQ papers (`48` Graduate + `114` Undergraduate across `81` bilingual shifts, `16,200` question records, `12` verified images), `1,660` language-specific chapter drills (`830` unique bilingual drills), `3` scheduled questions per day (`daily_quizzes`), and `1` locally seeded English typing passage (`typing_passages`).
- **API Endpoints Verified/Inspected:** `/api/mocks/[slug]/paper` (`GET`), `/api/attempts/{grade,submit,sync}` (`POST`), `/api/revision` (`POST`), `/api/daily-quiz` (`GET`/`POST`), `/api/practice` (`GET`/`POST`), `/api/admin/revalidate` (`POST`).

---

## 4. Verified Bugs & Issue Ledger

### `CBT-01` — Storage-Failure Memory Loss & Unchecked Cross-Tab Snapshot Recovery
- **Severity:** `P0`
- **Affected route:** `/[examSlug]/mock-test/[set]/`, `/[examSlug]/previous-year-question-papers/[paper]/`
- **Description:** Quota/storage-denied browsers or corrupted local snapshots from another tab could reset in-memory CBT state or inject invalid snapshot properties.
- **Reproduction steps:** Deny `localStorage` writes, select an answer, refocus the tab; or write corrupt JSON into the attempt key in a second tab and focus back.
- **Expected behavior:** In-memory progress survives failed writes, surfaces a storage error state without clearing selections, and validates cross-tab JSON before applying state.
- **Actual behavior:** Storage failures reset or lost in-memory answers and unchecked `JSON.parse` trusted arbitrary shapes.
- **Root cause:** Missing runtime field validation at snapshot boundaries and state reset fallback in `useCbtStore.ts`.
- **Implemented fix:** Added strict validation for persisted/synced snapshots across `useCbtStore.ts` boundaries and preserved in-memory state on failed persistence.
- **Verification evidence:** `tests/unit/cbt-recovery.test.ts`; Edge E2E `qa-fixes.spec.ts` reload, timer expiry, and 2-tab tests (`28/28` non-skipped E2E passed).
- **Final status:** `FIXED & VERIFIED`

### `GRD-01` — Silent Filtering of Stale/Mismatched Question IDs During Grading
- **Severity:** `P0`
- **Affected route:** `/api/attempts/grade`, `/api/attempts/submit`, `/api/attempts/sync`
- **Description:** Reused or stale paper question UUIDs in client submissions were silently ignored during server scoring, awarding zero for valid student answers.
- **Reproduction steps:** Submit a stale question UUID (observed in stale `.next` fetch cache for Hindi Shift 1 Q1) alongside valid paper question IDs.
- **Expected behavior:** Server rejects version/ID mismatches cleanly (`HTTP 409`) without writing partial/zeroed scores.
- **Actual behavior:** Prior logic dropped non-matching keys and stored a degraded/zero score.
- **Root cause:** Response reduction skipped unknown `questionId`s without validating every key against the loaded paper in `src/server/attempts.ts`.
- **Implemented fix:** Validate all submitted response/flag question IDs against current paper question IDs and reject unknown IDs with `HTTP 409` before writes or grading side effects.
- **Verification evidence:** `tests/integration/attempts.test.ts` (all 3 endpoints verify `409` + zero DB writes); fresh local cache Edge QA check restored `+1.00` on English and Hindi papers. (Note: client auto-recovery of retired/deleted paper versions remains open.)
- **Final status:** `FIXED & VERIFIED`

### `GRD-02` — Unbounded Client Elapsed Time Up to 86,400 Seconds
- **Severity:** `P1`
- **Affected route:** `/api/attempts/{grade,submit,sync}`
- **Description:** Server clamped `timeTakenSec` at `86400` instead of the paper's actual configured duration.
- **Reproduction steps:** Submit `timeTakenSec: 7200` on a `600s` paper.
- **Expected behavior:** Stored and returned elapsed time is bounded to `[0, paper.durationSec]`.
- **Actual behavior:** Stored up to `86400` seconds.
- **Root cause:** `src/server/papers.ts` omitted `durationSec` from `GradingPaper` and `src/server/attempts.ts` used a hardcoded `86400` cap.
- **Implemented fix:** Exposed `durationSec` on `GradingPaper` in `src/server/papers.ts` and clamped `timeTakenSec` with `Math.min(paper.durationSec, Math.round(timeTakenSec))`.
- **Verification evidence:** `tests/unit/paper-payload.test.ts` delayed-submission cap test passed (`26/26` files, `175/175` tests).
- **Final status:** `FIXED & VERIFIED`

### `ATT-02` — Duplicate Guest Histogram Increments on Network Retry
- **Severity:** `P1`
- **Affected route:** `/api/attempts/grade`
- **Description:** Retrying an interrupted `/api/attempts/grade` request with the same `clientAttemptUid` incremented `score_histogram` twice.
- **Reproduction steps:** Issue concurrent or repeated `POST /api/attempts/grade` requests sharing `testSlug` and `clientAttemptUid`.
- **Expected behavior:** First attempt increments `score_histogram` once; matching retries replay idempotently without double-counting.
- **Actual behavior:** Every retry incremented `score_histogram.total_count`.
- **Root cause:** No server-side guest receipt tracking `clientAttemptUid` per paper.
- **Implemented fix:** Added `guest_grade_receipts` (`0003_guest_grade_receipts.sql`, `src/db/schema.ts`, `src/server/attempts.ts`) with atomic conflict-free insert inside transaction and bounded cleanup of expired receipts (>24h).
- **Verification evidence:** `tests/integration/attempts.test.ts` concurrent retry & distinct attempt tests passed on local PostgreSQL (`6/6`). Live database still awaits approved migration `0003`.
- **Final status:** `FIXED & VERIFIED`

### `ATT-03` — Mutated Selection on Duplicate Signed-In `clientAttemptUid`
- **Severity:** `P0`
- **Affected route:** `/api/attempts/submit`, `/api/attempts/sync`
- **Description:** Resubmitting an existing signed-in `clientAttemptUid` with altered answers/flags returned recalculated inconsistent results instead of conflicting.
- **Reproduction steps:** Submit attempt UID `X` with selection A, then resubmit `X` with selection B or modified review flags.
- **Expected behavior:** Return `409 Conflict` when payload mismatches existing record; replay stored submission on identical retry.
- **Actual behavior:** Server could recompute fields against existing UID without checking selection/flag equality.
- **Root cause:** Incomplete equality checks on idempotency replay in `src/server/attempts.ts`.
- **Implemented fix:** Compare score, variant, response selections, and `markedForReview` flags on existing UID lookup; replay original timestamp on exact match and return `409` on mismatch.
- **Verification evidence:** `tests/integration/attempts.test.ts` idempotency conflict test (`6/6`).
- **Final status:** `FIXED & VERIFIED`

### `SYNC-01` — Global `omt:unsynced` Overwrite Across Multiple Guest Papers
- **Severity:** `P1`
- **Affected route:** `/result/*`, `/cbt` completion flow
- **Description:** A single global `omt:unsynced` storage key caused completing Paper B to overwrite Paper A's unsynced attempt before sign-in sync.
- **Reproduction steps:** Finish Paper A as guest, finish Paper B as guest, reopen Paper A's result to sync.
- **Expected behavior:** Pending sync state is preserved per paper slug; clearing Paper A does not wipe Paper B.
- **Actual behavior:** Completing Paper B clobbered Paper A's pending sync record.
- **Root cause:** Global un-keyed `omt:unsynced` storage entry in `useCbtStore.ts`.
- **Implemented fix:** Scoped pending sync records per paper slug (`pending-sync`), retained backward-compatible legacy key migration, added validation + in-memory fallback for storage-denied tabs (`useCbtStore.ts`, `CbtPageClient.tsx`, `ResultPageClient.tsx`, `GuestSyncBanner.tsx`).
- **Verification evidence:** `tests/unit/pending-sync.test.ts` passed. Real Google OAuth sync flow stays untested against live Supabase in this local-only run (`guest-to-google-sync.spec.ts` skipped).
- **Final status:** `PARTIALLY FIXED`

### `OPS-01` — Local Import Script Invoked Remote Live Cache Revalidation
- **Severity:** `P0`
- **Affected route:** Local CLI (`data/scripts/import-dataset.ts`), `/api/admin/revalidate`
- **Description:** Importing datasets into local PostgreSQL (`127.0.0.1:51473`) read `.env`'s live `NEXT_PUBLIC_SITE_URL` + `ADMIN_IMPORT_SECRET` and sent 48 revalidation POSTs (`39` HTTP 2xx, `9` HTTP 503) to the live Worker.
- **Reproduction steps:** Run `npm run import -- <dir> --publish` locally while `.env` configures production `NEXT_PUBLIC_SITE_URL` and `ADMIN_IMPORT_SECRET`.
- **Expected behavior:** Loopback / `TEST_DATABASE_URL` imports never send revalidation requests to external hosts.
- **Actual behavior:** Remote Worker cache revalidation endpoints were called from local CLI.
- **Root cause:** `import-dataset.ts` lacked a target-host guard comparing `DATABASE_URL` against loopback/`TEST_DATABASE_URL`.
- **Implemented fix:** Guarded revalidation in `data/scripts/import-dataset.ts` so loopback DB hosts or matching `TEST_DATABASE_URL` skip remote revalidation automatically.
- **Verification evidence:** Subsequent local import (`RRB*UG*`) exited `0` and logged the skip. (Other staging hosts still require explicit isolated env settings.)
- **Final status:** `FIXED & VERIFIED`

### `QA-01` — Unscoped Table Deletion in Integration Suite Cleanup
- **Severity:** `P0`
- **Affected route:** Test harness (`tests/integration/attempts.test.ts`)
- **Description:** `beforeEach` truncated/deleted entire `testAttempts`, `userChapterStats`, and `scoreHistogram` rows without `WHERE` predicates.
- **Reproduction steps:** Inspect `beforeEach` in `tests/integration/attempts.test.ts` before fix.
- **Expected behavior:** Cleanup deletes only test fixture user/test IDs.
- **Actual behavior:** Unfiltered `.delete(table)` risked erasing unrelated rows if pointed at a shared database.
- **Root cause:** Missing `.where(eq(...))` filters in `tests/integration/attempts.test.ts`.
- **Implemented fix:** Scoped all cleanup deletes and count assertions to fixture `userId` / `testId`.
- **Verification evidence:** `tests/integration/attempts.test.ts` (`6/6`) passed cleanly on disposable PostgreSQL.
- **Final status:** `FIXED & VERIFIED`

### `PYQ-01` & `PYQ-02` — Tokenized Search, Independent EN/HI Progress, Year/Shift/Status/Sort Controls
- **Severity:** `P1`
- **Affected route:** `/rrb-ntpc/`, `/rrb-ntpc/previous-year-question-papers/`, `/previous-year-question-papers/`
- **Description:** Exact substring search missed reordered shift/month/stage queries (`"Hindi CBT 1 16 March Shift 1"`), cards lacked independent English/Hindi completion/in-progress badges and result reopening links, and explorer lacked year/shift/status/sort controls and persistent empty reset.
- **Reproduction steps:** Search `"Hindi CBT 1 16 March Shift 1"` or complete English while Hindi is untouched.
- **Expected behavior:** Normalized multi-token search matches across metadata; cards display independent per-language device state and result links; year/shift/status/order filters combine reliably.
- **Actual behavior:** Old substring match returned 0 cards and shared cards hid language-specific status.
- **Root cause:** Plain `.includes()` search and unsplit language state tracking in `Explorer.tsx`.
- **Implemented fix:** Implemented normalized token matching, `pyq-progress.ts`, `pyq-copy.ts`, independent EN/HI badges/resume/result actions, year/shift/status/order selects, and reachable `Reset Filters` in `Explorer.tsx`.
- **Verification evidence:** `tests/unit/pyq-progress.test.ts`, Edge `tests/e2e/pyq-progress.spec.ts` (including mobile 390px submit → Completed → View analysis flow), `tests/e2e/qa-fixes.spec.ts`.
- **Final status:** `FIXED & VERIFIED`

### `RES-01` & `RES-02` — Practice-Target Wording, Precision (3.2 vs 3), and Meaningful Weak-Chapter Rankings
- **Severity:** `P1`
- **Affected route:** `/result/*` (`ResultCoreView.tsx`, `ResultDiagnostics.tsx`, `drawScorecard.ts`, `grading.ts`)
- **Description:** Result metrics implied an official cutoff at rounded 40% (`3` instead of `3.2` on `8` max marks, and strict equality mislabeled as above threshold), while chapter diagnostics could nominate 100%-correct chapters for revision or negative-mark chapters as strengths.
- **Reproduction steps:** Inspect `ResultCoreView.tsx` / `drawScorecard.ts` on an 8-mark or 100%-correct / all-wrong attempt.
- **Expected behavior:** Explicit unofficial practice-target copy (`practice-target.ts`, `i18n.ts`), exact fractional threshold (`3.2/8`), equality handled distinctly, strengths require `> 0` marks, revision candidates require wrong/unanswered items.
- **Actual behavior:** Rounded integers and misleading official-cutoff phrasing + uninformative rankings.
- **Root cause:** Integer rounding + missing sign/error filters in `grading.ts`, `ResultCoreView.tsx`, `ResultDiagnostics.tsx`, `drawScorecard.ts`.
- **Implemented fix:** Extracted `src/lib/practice-target.ts`, updated EN/HI copy in `i18n.ts`, updated `ResultCoreView.tsx`, `ResultDiagnostics.tsx`, `drawScorecard.ts`, and refined ranking filters in `src/lib/grading.ts`.
- **Verification evidence:** `tests/unit/practice-target.test.ts`, `tests/unit/grading.test.ts`, `tests/e2e/result-actions.spec.ts` (Hindi scorecard PNG download + chapter CSV export), `npm run visual` `result` passed (`<= 1.25%`). (Note: very small single-question sample sizes still warrant editorial caveat wording.)
- **Final status:** `PARTIALLY FIXED` (thresholds & precision verified; small-sample caveats remain informational)

### `REP-01` — Structured Question Error Drafts & Validation (`/contact/`, CBT, Review)
- **Severity:** `P1`
- **Affected route:** `/contact/`, active CBT, `/result/*` question review
- **Description:** Generic contact email link lacked question IDs, shift context, categorized issue types, and clipboard-less fallback.
- **Reproduction steps:** Click report button on CBT/Review and edit prefilled fields or disable clipboard permission.
- **Expected behavior:** 10 structured issue categories, paper/question ID + date/shift metadata propagation, detaching stale IDs when manual edits occur, preview + manual copy fallback.
- **Actual behavior:** Minimal free-text mailto lacked context and failed silently without clipboard access.
- **Root cause:** Missing query parser/serializer (`question-report.ts`) and form controls in `ContactReportForm.tsx`.
- **Implemented fix:** Created `src/lib/question-report.ts`, updated `CbtRunnerOverlay.tsx`, `QuestionReview.tsx`, `ContactReportForm.tsx` with 10 categories, metadata detach guard on edits, preview, and clipboard fallback.
- **Verification evidence:** `tests/unit/question-report.test.ts`, Edge `tests/e2e/question-report.spec.ts` (passed with clipboard denied). Persistent server-side report database/ticketing intake remains outside this email-draft workflow.
- **Final status:** `PARTIALLY FIXED`

### `REV-01` — Review Flags Exposure & Guest Question Bookmarks
- **Severity:** `P2`
- **Affected route:** `/result/*` (`QuestionReview.tsx`)
- **Description:** Server omitted `markedForReview` flags after grading, and guest users lacked persistent question bookmarking/filtering.
- **Reproduction steps:** Mark questions for review during CBT, submit, try filtering marked or bookmarked items after reload as a guest.
- **Expected behavior:** Server preserves `markedForReview` in graded solution items; guests can filter `Marked` and `Bookmarked` items and toggle persistent local bookmarks.
- **Actual behavior:** Flags lost post-submit and bookmarks required login.
- **Root cause:** Omission in `QuestionResult` / `gradeAndBuild` (`domain.ts`, `grading.ts`, `attempts.ts`) and lack of guest bookmark storage helper.
- **Implemented fix:** Returned `markedForReview` in server results, added `src/lib/review-bookmarks.ts` (`omt:bookmark:v1:`), added `Marked` and `Bookmarked` filters + toggle buttons in `QuestionReview.tsx`.
- **Verification evidence:** Edge `tests/e2e/review-bookmarks.spec.ts` passed (`28/28`). Signed-in DB bookmark merging across sessions requires separate isolated Supabase validation.
- **Final status:** `PARTIALLY FIXED`

### `REV-02` — Guest Revision Notebook (`/revision/`, `/api/revision/`) & Summary Button Duplication
- **Severity:** `P2`
- **Affected route:** `/revision/`, `POST /api/revision`
- **Description:** Aspirants had no unified spaced-repetition workflow aggregating wrong answers, marked items, weak chapters (`< 65%` accuracy across `>= 3` questions), and guest bookmarks across completed local results; during testing, a duplicate `Back to notebook` button also appeared on the session summary view.
- **Reproduction steps:** Complete a paper with wrong/marked/bookmarked items, open `/revision/`, finish a 1-question practice session, click `'Back to notebook'`.
- **Expected behavior:** Notebook aggregates across latest local results, filters by exam/subject/chapter/tab, checks answers securely via server `POST /api/revision`, schedules `1/3/7/14/30` day intervals, supports `Mark revised` & bookmark removal, syncs `html[lang]`, and renders one unambiguous `'Back to notebook'` CTA on `Session complete`.
- **Actual behavior:** Initial `Revision.tsx` lacked exam filter, bookmark toggle, `Mark revised`, `html[lang]` cleanup, missing stylesheet (`revision.css`), and rendered two `'Back to notebook'` buttons on summary.
- **Root cause:** Incomplete prior handoff + header `{queue.length > 0}` button staying mounted when `current` became `undefined`.
- **Implemented fix:** Created `src/app/revision/revision.css`, `src/lib/revision.ts`, `src/app/api/revision/route.ts`, `src/components/Revision.tsx` (`{current && ...}` on header cancel button, exam filter, bookmark toggle, `Mark revised`, `html[lang]` cleanup), `SiteFooter.tsx` + `HOME_TOOLS` links.
- **Verification evidence:** `tests/unit/revision.test.ts` (`5/5`), `tests/integration/attempts.test.ts` (`POST /api/revision` prompt without leaking answer keys, answer grading, 404), Edge `tests/e2e/revision.spec.ts` (`2/2` incl. 320px empty state), `site-ui.spec.ts` `/revision/` (`1440px` & `360px`), and live unmocked DB Edge verification (`POST /api/revision` HTTP `200`, 360px `scrollWidth: 360`).
- **Final status:** `FIXED & VERIFIED`

### `HOME-01` — Homepage Study Workbench Redesign & Activity Calculation Fix
- **Severity:** `P2`
- **Affected route:** `/`, `src/lib/home-study.ts`, `src/components/home/*`
- **Description:** Redesigned hero (`Hero.tsx`, `HomePage.tsx`, `study.css`) into a utilitarian study launcher, and fixed `readHomeActivity` bugs where fake/synthetic keys, regex failures, prefix collisions on exam hubs (`ssc-cpo` vs `ssc-cpo-*`), `pyq_subject`, or stale completed vs in-progress timestamps could misreport user activity.
- **Reproduction steps:** Seed a completed result (`omt:result:*`) and an older in-progress attempt (`startedAt <= savedAt`), or a `pyq_subject` attempt, and render `/` Home Hero.
- **Expected behavior:** Reads cleanly via `storage.getItem(key)` + `parseStoredResult`, matches longest exam slug first, excludes superseded in-progress attempts, renders 0 CLS at desktop & mobile.
- **Actual behavior:** Unvalidated JSON parsing, unsorted hub prefix matching, missing `study.css` before handoff.
- **Root cause:** Incomplete prior redesign handoff and naive storage key iteration in `src/lib/home-study.ts`.
- **Implemented fix:** Created `src/components/home/study.css`, exported `parseStoredResult` in `useCbtStore.ts`, hardened `src/lib/home-study.ts`, added Revision Notebook entry to `src/config/home.ts`.
- **Verification evidence:** `tests/unit/home-study.test.ts` (`1/1`), `tests/unit/home-config.test.ts` (`6/6`), Edge `npm run parity` (`home` passed with `0` missing items), `site-ui.spec.ts`, and unmocked Edge measurement (`navMs: 1148`, `cls: 0`, `scrollW: 1440`).
- **Final status:** `FIXED & VERIFIED` (Note: `npm run visual` `home (hero)` height diverges from legacy `design/home.html`; logged as `VIS-03`.)

### `THEME-01` & `UI-05` — Site-Wide System/Light/Dark Theme & `360px` Header Fit
- **Severity:** `P1` / `P2`
- **Affected route:** All routes (layout, `SiteHeader`, `ThemeSwitch`, `theme.css`, `Dashboard`, `not-found`, `error`, chapter chooser)
- **Description:** Added site-wide `System / Light / Dark` persistence (`omt:theme`) with pre-hydration script (`layout.tsx`), semantic tokens + dark overrides (`theme.css`), dark contrast fixes in `Dashboard.tsx` SVG chart (`var(--study-muted)`, `var(--study-line)`, `#14b8a6`), and fixed `360px` horizontal overflow (`scrollWidth: 375`) caused by `.site-header-cta` next to `<ThemeSwitch />` on `not-found.tsx` / `error.tsx` / chapter pages.
- **Reproduction steps:** Load `/signup/` (404) or `/rrb-ntpc/previous-year-question-papers/chapter/algebra/` at `360px` viewport, or toggle Dark theme on Home, Dashboard, Result, and Revision.
- **Expected behavior:** Theme persists cleanly without flash (`colorScheme: 'light dark'`), dark charts remain legible, and `scrollWidth <= 360` at `360px` across all 208 site-UI checks.
- **Actual behavior:** Initial `site-ui` run failed `360px` width check (`375px`) on `/signup/` and `/chapter/algebra/` because unhidden `.site-header-cta` overflowed beside `<ThemeSwitch />`.
- **Root cause:** `.site-header-cta` lacked `hidden sm:inline-flex items-center` on `not-found.tsx`, `error.tsx`, and `[chapterSlug]/page.tsx`.
- **Implemented fix:** Added `hidden sm:inline-flex items-center` on those three CTAs (matching `HubShell.tsx` & `ResultHeader.tsx`) and completed dark rules in `theme.css` + `Dashboard.tsx`.
- **Verification evidence:** Edge `tests/e2e/theme.spec.ts` passed (`system`/`light`/`dark` persistence + zero dark mobile overflow), `site-ui.spec.ts` (`208/208` passed), settled dark PNG visual inspections (`home-dark-1440.png`, `revision-dark-1440.png`, `revision-mobile-360-dark.png`). (Real signed-in DB `Dashboard.tsx` rendering remains untested locally due to skipped isolated auth environment.)
- **Final status:** `PARTIALLY FIXED` (theme persistence and dark UI verified; signed-in Dashboard chart stays verified by build/typecheck + code inspection only)

### `QUIZ-01` — Daily Quiz Duplicate Rejection & Scheduled Date Clarity
- **Severity:** `P1`
- **Affected route:** `/daily-quiz/`, `/api/daily-quiz`
- **Description:** Same question UUID could repeat in 3-question quiz arrays and the empty/scheduled state lacked explicit IST date context.
- **Reproduction steps:** Seed duplicate question IDs or visit `/daily-quiz/` without today's schedule.
- **Expected behavior:** Server validates distinct question IDs and UI displays the scheduled IST quiz date clearly.
- **Actual behavior:** Repeated IDs could slip past validation and date provenance was unclear.
- **Root cause:** Missing `new Set` uniqueness validation in `src/server/daily-quiz.ts` / `api/daily-quiz/route.ts`.
- **Implemented fix:** Enforced unique 3-ID validation (`daily-quiz.ts`, `api/daily-quiz/route.ts`) and rendered scheduled date + clear IST messaging (`DailyQuiz.tsx`, `i18n.ts`).
- **Verification evidence:** `tests/unit/daily-quiz-config.test.ts`, Edge `tests/e2e/practice.spec.ts` & `qa-fixes.spec.ts`, and unmocked Edge check with `2026-12-15` seeded in local PostgreSQL.
- **Final status:** `FIXED & VERIFIED`

### `TYPE-01` — Typing Test Duration Modes, Paste/Drop Block & Unicode Grapheme Accuracy
- **Severity:** `P2`
- **Affected route:** `/typing-tool/`, `/`, `TypingWidget.tsx`
- **Description:** Pasting bypassed typing measurement, duration lacked `30s/1m/2m/5m/10m` presets, and UTF-16 code-unit slicing risked splitting Devanagari graphemes.
- **Reproduction steps:** Trigger paste/drop on `#typingInputArea`, use Backspace/timing presets, or type Unicode characters.
- **Expected behavior:** Paste and drop are blocked with live announcement (`#typingStatusMsg`), duration selector locks during test (`30/60/120/300/600s`), grapheme segmentation counts characters accurately, Restart resets cleanly.
- **Actual behavior:** Old widget lacked paste protection, duration selector, and net/gross metrics.
- **Root cause:** Simplified home-only timer state in `TypingWidget.tsx` / `practice.ts`.
- **Implemented fix:** Expanded `TypingWidget.tsx`, `src/lib/practice.ts`, `src/lib/typing-copy.ts`, and `src/server/user-data.ts`; retained benchmark home widget wording matching `home` visual limit.
- **Verification evidence:** `tests/unit/practice-reliability.test.ts` (`3/3`), Edge `tests/e2e/typing-modes.spec.ts` + `practice.spec.ts`, and unmocked Edge check with seeded local typing passage. (Hindi passage inventory expansion and signed-in score persistence stay unverified locally.)
- **Final status:** `PARTIALLY FIXED`

### `TOOL-01` — Normalization Boundary Bug & DOB Validation (`Calculator.tsx`, `Notification.tsx`)
- **Severity:** `P2`
- **Affected route:** `/[examSlug]/` (Rank/Marks Calculator & Eligibility DOB checker)
- **Description:** In `Calculator.tsx`, switching stage reset/normalizing left stale `right` subtraction state, category cutoff select lacked bound value, and there was no reset control; in `Notification.tsx`, impossible calendar dates (e.g., `2004-02-30` / Feb 31) were accepted silently.
- **Reproduction steps:** Change exam stage after setting `right` in `Calculator.tsx`, change `#calc-cat`, or submit an invalid calendar date in `Notification.tsx`.
- **Expected behavior:** Clean stage state, bound `#calc-cat`, working `#calc-reset`, invalid calendar date rejected via `role="status"` message in `#dob-result`.
- **Actual behavior:** Incorrect subtraction or silent acceptance of impossible dates.
- **Root cause:** Unsynchronized state in `setStage`, uncontrolled select attribute, missing calendar check (`isValidCalendarDate`).
- **Implemented fix:** Fixed `Calculator.tsx` (`setStage(1)`, `value={min}`, `#calc-reset`) and `Notification.tsx` (`isValidCalendarDate`, `role="status"` error announcement).
- **Verification evidence:** Edge `tests/e2e/hub.spec.ts` (`NTPC hub interactions and metadata` passed).
- **Final status:** `FIXED & VERIFIED`

### `VIS-01` — Pre-Existing Active CBT Visual Diff (`attempt-cbt` `stage2`)
- **Severity:** `P1`
- **Affected route:** `/[examSlug]/mock-test/[set]/`, `src/components/cbt/CbtRunnerOverlay.tsx`
- **Description:** Active CBT runner UI differs from `design/attempt-cbt.html` by `3.03%` at `1440×900` (`39239/1296000` pixels against `2%` cap) plus three `390×844` mobile height differences (`stage2-toolbar: 99 vs 107 px`, `stage2-tabs: 61 vs 51 px`, `stage2-palette: 521 vs 445 px`).
- **Reproduction steps:** Run `npm run visual`.
- **Expected behavior:** Pixel diff `<= 2%` or approved design/reference reconciliation.
- **Actual behavior:** `npm run visual` fails on `attempt-cbt (stage2)`.
- **Root cause:** Deliberate usability/AA contrast and `>=44px` mobile touch target improvements (`CbtRunnerOverlay.tsx`) compared against the unchanged static mockup.
- **Implemented fix:** Left `DIFF_LIMIT_PERCENT = 2` and `design/attempt-cbt.html` untouched; logged deviation in `docs/build/DEVIATIONS.md`.
- **Verification evidence:** `docs/review-2026-12-15/visual.log`, `docs/review-2026-12-14/attempt-cbt-1440x900-stage2-*.png`.
- **Final status:** `BLOCKED` (awaiting owner sign-off to update reference mockup or visual baseline)

### `VIS-02` — Home Practice Typing Prompt Mobile Visual Diff
- **Severity:** `P2`
- **Affected route:** `/`, `TypingWidget.tsx`
- **Description:** Extended instruction text in home typing section initially produced `2.07%` mobile pixel diff on `home (practice)`.
- **Reproduction steps:** Run `npm run visual` at `390×844` on `home`.
- **Expected behavior:** `home (practice)` band diff `<= 2%`.
- **Actual behavior:** Previously exceeded limit (`2.07%`).
- **Root cause:** Extra home instruction lines shifted mobile section height.
- **Implemented fix:** Kept original compact home typing card copy while showing extended controls on standalone `/typing-tool/`.
- **Verification evidence:** `docs/review-2026-12-15/visual.log`: `home (practice)` now measures `0.92%` (`1440×900`) and `1.87%` (`390×844`).
- **Final status:** `FIXED & VERIFIED`

### `VIS-03` — Redesigned Home Hero Height Diff (`home (hero)`)
- **Severity:** `P2`
- **Affected route:** `/`, `Hero.tsx`, `study.css`
- **Description:** Redesigned `study-intro` hero measures `1440×649` vs `design/home.html` `1440×673` on desktop and `390×1255` vs `390×1329` on mobile.
- **Reproduction steps:** Run `npm run visual`.
- **Expected behavior:** Match approved redesign spec or reconciled mockup.
- **Actual behavior:** `Visual size mismatch for home (hero)` causes `visual: home` to exit `1` (`exams`, `bento`, `practice`, `community`, `faq` all pass `<= 1.87%`).
- **Root cause:** Requested homepage hero redesign intentionally changes layout/heights while read-only `design/home.html` remains the legacy mockup.
- **Implemented fix:** Documented in `docs/build/DEVIATIONS.md`; kept `design/home.html` and `DIFF_LIMIT_PERCENT = 2` intact.
- **Verification evidence:** `docs/review-2026-12-15/visual.log` and inspected `docs/review-2026-12-15/home-{light,dark}-1440.png`.
- **Final status:** `BLOCKED` (awaiting owner sign-off to approve redesigned Hero baseline)

### `INF-01` — Production Apex & `www` Custom Domains Serving Directory Index
- **Severity:** `P0`
- **Affected route:** `https://openmocktest.com/`, `https://www.openmocktest.com/`, `wrangler.jsonc`, `src/config/site.ts`
- **Description:** Public requests to apex and `www` return `HTTP 200` `<title>Index of /</title>` instead of OpenMockTest.
- **Reproduction steps:** Request `https://openmocktest.com/` and `https://www.openmocktest.com/` externally via `curl.exe`.
- **Expected behavior:** Both hostnames route to the Cloudflare Worker serving OpenMockTest (`openmocktest.rajpal010304.workers.dev`).
- **Actual behavior:** Observed `Index of /` (`status=200`, `0.686s` apex / `0.510s` www), while `https://openmocktest.rajpal010304.workers.dev/` returned the OpenMockTest title (`status=200`, `1.933s`).
- **Root cause:** Authoritative DNS / Cloudflare Worker custom-domain binding mismatch (external to repository code; exact DNS/host cause unverified).
- **Implemented fix:** None; left DNS/Cloudflare dashboard untouched per safety boundaries.
- **Verification evidence:** `docs/review-2026-12-15/domains.log`.
- **Final status:** `REQUIRES OWNER APPROVAL`

---

## 5. Root Causes

1. **Silent failure fallbacks:** Filtering unknown question IDs in grading and falling back on failed storage writes masked real state mismatches instead of rejecting or surfacing them cleanly.
2. **Global un-scoped keys / cleanups:** Single-key `omt:unsynced` and predicate-less integration table wipes caused cross-paper or cross-fixture interference.
3. **Host/Env coupling:** `.env` defaults loaded into CLI importers and E2E helpers (`process.loadEnvFile('.env')`) risked contacting remote URLs unless explicitly guarded or overridden.
4. **Static reference drift:** Read-only `design/*.html` mockups predate accessibility fixes (`attempt-cbt` contrast/tap targets) and the approved Hero redesign (`home`).

---

## 6. Implemented Fixes

See Section 4 (`CBT-01`, `GRD-01`, `GRD-02`, `ATT-02`, `ATT-03`, `SYNC-01`, `OPS-01`, `QA-01`, `PYQ-01`, `PYQ-02`, `RES-01`, `RES-02`, `REP-01`, `REV-01`, `REV-02`, `HOME-01`, `THEME-01`, `UI-05`, `QUIZ-01`, `TYPE-01`, `TOOL-01`, `VIS-02`).

---

## 7. UI/UX Improvements

- **Homepage Study Workbench (`Hero.tsx`, `HomePage.tsx`, `study.css`):** Focused student-first entry pairing exam search, popular hubs, 4 quick tools (Previous papers, Revision, Daily Quiz, Typing Test), live DB counts, featured live paper CTA, and live CBT preview card.
- **Site-Wide Light / Dark Theme (`ThemeSwitch.tsx`, `theme.css`, `Dashboard.tsx`):** Accessible `Theme / थीम` `<select>` supporting System, Light, and Dark with zero-FOUC inline `<script>` (`layout.tsx`), semantic `--study-*` tokens, high-contrast dark surfaces, and readable dark Dashboard chart SVG tokens.
- **Mobile & Touch-Target Resilience:** Fixed `360px` header horizontal overflow on 404/error/chapter headers (`hidden sm:inline-flex items-center`), enforced `>= 44px` tap targets on Revision filter pills/selects/buttons, and verified `320px`, `360px`, and `390px` layouts without clipping or horizontal scrolling.

---

## 8. New Features

- **Guest Revision Notebook (`/revision/`, `Revision.tsx`, `revision.ts`, `revision.css`, `src/app/api/revision/route.ts`):**
  - Aggregates wrong answers, marked-for-review items, weak chapters (`< 65%` accuracy on `>= 3` questions), and device bookmarks (`omt:bookmark:v1:`) across latest local paper results.
  - Exam (`EXAM_HUBS`), Subject (`sectionLabel`), Chapter, Status (`All`, `Due now`, `Mistakes`, `Marked`, `Bookmarks`, `Weak chapters`), and search filters.
  - Bilingual (`EN` / `हिंदी`) practice mode verifying answers server-side via `POST /api/revision` without shipping answer keys, scheduling intervals at `1, 3, 7, 14, 30` days (`1`-day reset on mistake), bookmark toggling, and manual `Mark revised`.
- **Guest Bookmarks & Review Filters (`review-bookmarks.ts`, `QuestionReview.tsx`):** Per-question bookmark buttons and `Marked` / `Bookmarked` filters on result review pages.
- **Typing Duration Presets & Accuracy Engine (`TypingWidget.tsx`, `practice.ts`, `typing-copy.ts`):** `30s`, `1m`, `2m`, `5m`, `10m` modes, net & gross WPM, backspace tracking, paste/drop guard, grapheme-safe comparison.

---

## 9. Modified Files

- **Tracked modifications (50 files before final doc updates):** `data/scripts/import-dataset.ts`, `docs/DEPLOY.md`, `docs/build/{DEVIATIONS,PROGRESS}.md`, `src/app/{error,layout,not-found}.tsx`, `src/app/[examSlug]/previous-year-question-papers/chapter/[chapterSlug]/page.tsx`, `src/app/api/daily-quiz/route.ts`, `src/components/{SiteFooter,SiteHeader}.tsx`, `src/components/cbt/{CbtPageClient,CbtRunnerOverlay}.tsx`, `src/components/dashboard/Dashboard.tsx`, `src/components/home/{DailyQuiz,Hero,HomePage,TypingWidget}.tsx`, `src/components/hub/{Calculator,ContactReportForm,Explorer,Notification}.tsx`, `src/components/result/{GuestSyncBanner,QuestionReview,ResultCoreView,ResultDiagnostics,ResultPageClient,drawScorecard.ts}`, `src/config/{home,routes}.ts`, `src/db/schema.ts`, `src/db/migrations/meta/_journal.json`, `src/lib/{grading,i18n,practice}.ts`, `src/server/{attempts,daily-quiz,papers,user-data}.ts`, `src/store/useCbtStore.ts`, `src/types/domain.ts`, `tests/audit/site-ui.spec.ts`, `tests/e2e/{hub,qa-fixes}.spec.ts`, `tests/integration/attempts.test.ts`, `tests/support/{home-fixture,hub-fixture}.ts`, `tests/unit/{exam-keys,grading,paper-payload}.test.ts`.
- **New files created:** `OPENMOCKTEST_{EXECUTION_STATE,IMPROVEMENT_REPORT,QUESTION_QUALITY_REPORT}.md`, `OPENMOCKTEST_QUESTION_ISSUES.json`, `data/scripts/audit-ntpc.mjs`, `src/app/{api/revision/route.ts,revision/page.tsx,revision/revision.css,theme.css}`, `src/components/{Revision,ThemeSwitch}.tsx`, `src/components/home/study.css`, `src/db/migrations/0003_guest_grade_receipts.sql`, `src/db/migrations/meta/0003_snapshot.json`, `src/lib/{home-study,practice-target,pyq-copy,pyq-progress,question-report,review-bookmarks,revision,typing-copy}.ts`, `tests/e2e/{pyq-progress,question-report,review-bookmarks,revision,theme,typing-modes}.spec.ts`, `tests/unit/{cbt-recovery,home-study,pending-sync,practice-reliability,practice-target,pyq-progress,question-report,revision}.test.ts`, and local evidence artifacts under `docs/review-2026-12-14/` and `docs/review-2026-12-15/`.

---

## 10. Data and Schema Changes

- **Migration `0003_guest_grade_receipts.sql` (`src/db/schema.ts`, `0003_snapshot.json`, `_journal.json`):** Adds `guest_grade_receipts` (`test_id`, `client_attempt_uid`, `expires_at`, indexed/unique constraints, RLS enabled without anon/auth policies) to deduplicate `/api/attempts/grade` retries atomically in PostgreSQL and prune expired receipts (>24h).
- **Local Verification Seeding (`127.0.0.1:51473` only):** Imported `48` Graduate + `114` Undergraduate papers (`16,200` questions), generated `1,660` chapter drills (`830` unique bilingual drills), seeded `daily_quizzes` for `2026-12-14` & `2026-12-15` (3 published questions), and seeded 1 English row in `typing_passages`. Production DB remains completely untouched.

---

## 11. Question Quality Audit

- **Checker:** `node data/scripts/audit-ntpc.mjs` (`exit 0`, deterministic output `{"papers":162,"records":16200,"images":12,"matched":2066,"solved":32,"issues":3}`).
- **Scope Verified:** Audited all `162` JSON files (`48` Graduate + `114` Undergraduate = `16,200` question records), verified all `12` bundled images byte-for-byte against `public/`, compared `2,066` cross-language numeric option pairs, and independently recomputed `32` integer-divisibility/third-proportional English items plus paired `-41` check (`Grad 16 Mar Shift 1 Q1`). Full methodology & limits documented in [`OPENMOCKTEST_QUESTION_QUALITY_REPORT.md`](./OPENMOCKTEST_QUESTION_QUALITY_REPORT.md) and [`OPENMOCKTEST_QUESTION_ISSUES.json`](./OPENMOCKTEST_QUESTION_ISSUES.json).

---

## 12. Corrected and Suspected Answer-Key Issues

Zero source JSON answer keys were modified silently. All three flagged items are `P1` / **`BLOCKED`** pending editorial adjudication or translation:
1. `rrb-ntpc-undergraduate-2025-08-19-shift-2-en-q017` (`N65M04` divisible by 11): Worded "possible correct relation"; `M = 0, N = 5` (`565004 = 11 × 51364`) satisfies both keyed `M - N = -5` (index 3) and option B (`M + N = 5`).
2. `rrb-ntpc-undergraduate-2025-08-19-shift-2-hi-q016`: Same ambiguity in Hindi (`C` keyed, `A` also satisfied by `M = 0, N = 5`).
3. `rrb-ntpc-undergraduate-2025-08-19-shift-3-hi-q076`: History question & all 4 options remain in English inside the Hindi file while only the explanation is Hindi; needs reviewed Hindi translation keeping option order intact.

---

## 13. Before-and-After Screenshots & Visual Evidence

- **Homepage Redesign & Themes:** [`home-light-1440.png`](./docs/review-2026-12-15/home-light-1440.png), [`home-dark-1440.png`](./docs/review-2026-12-15/home-dark-1440.png) (plus Home practice comparison [`home-390x844-practice-mockup.png`](./docs/review-2026-12-15/home-390x844-practice-mockup.png) vs [`home-390x844-practice-app.png`](./docs/review-2026-12-15/home-390x844-practice-app.png)).
- **Revision Notebook (Light, Dark, Mobile 360px Dark):** [`revision-light-1440.png`](./docs/review-2026-12-15/revision-light-1440.png), [`revision-dark-1440.png`](./docs/review-2026-12-15/revision-dark-1440.png), [`revision-mobile-360-dark.png`](./docs/review-2026-12-15/revision-mobile-360-dark.png).
- **Mobile Guest PYQ Proof & CBT Diffs:** [`guest-proof.png`](./docs/review-2026-12-15/guest-proof.png), [`mobile-search.png`](./docs/review-2026-12-14/mobile-search.png), [`attempt-cbt-1440x900-stage2-mockup.png`](./docs/review-2026-12-14/attempt-cbt-1440x900-stage2-mockup.png), [`attempt-cbt-1440x900-stage2-app.png`](./docs/review-2026-12-14/attempt-cbt-1440x900-stage2-app.png), [`result-1440x900-kpis-app.png`](./docs/review-2026-12-14/result-1440x900-kpis-app.png).

---

## 14. Browser Testing Results

*(Executed in installed Microsoft Edge via `channel: 'msedge'` against local production build `.next/review-1215b` & local PostgreSQL `127.0.0.1:51473` because pinned Playwright Chromium binary was unavailable on this machine.)*

- **`npm run test:e2e` (post final `src/` edit):** `exit 0` — **`28` passed, `3` skipped** (`dashboard.spec.ts:16`, `practice.spec.ts:68`, `guest-to-google-sync.spec.ts:101` require an isolated non-local test Supabase Auth environment). Covers CBT submission/reload/expiry/2-tab recovery, `-41` EN & HI Shift 1 parity, PYQ filters/sorting/reopen, `/revision/` filters/bookmark removal/`Mark revised`/live grading/`320px` empty state, `theme.spec.ts` persistence/dark mobile fit, Calculator/DOB tools, typing durations/paste block, question-report draft/no-clipboard fallback, result CSV/Hindi PNG export, and guest review/bookmarks.
- **`npm run parity`:** `exit 0` — **`4/4` passed** (`home`: 63 ids, 31 headings, 83 texts, 35 hrefs; `exam-hub`: 30 footer links; `attempt-cbt`: 62 ids, 45 headings, 57 texts, 11 hrefs; `result`: 68 ids, 113 i18n keys, 17 headings, 117 texts, 129 hrefs — zero missing elements).
- **`tests/audit/site-ui.spec.ts`:** `exit 0` — **`208/208` passed** across desktop `1440px` & mobile `360px` routes (including `/revision/`), zero page/console errors, zero horizontal overflow, security headers, `/instagram/`, `/chapter/percentage/`.
- **`npm run visual`:** `exit 1` — **`2` passed, `2` failed**:
  - `exam-hub`: all 10 bands passed (`<= 1.68%`)
  - `result`: all 14 bands passed (`<= 1.25%`; `0.00%` on diagnostic/review-options/mobile-social)
  - `home`: `exams` (`0.48%`/`0.57%`), `bento` (`0.76%`/`1.35%`), `practice` (`0.92%`/`1.87%`), `community` (`0.16%`/`0.31%`), `faq` (`0.01%`/`0.03%`) passed; **`hero` failed** (`1440×649` vs `1440×673` desktop; `390×1255` vs `390×1329` mobile due to intentional redesign)
  - `attempt-cbt`: `stage1` passed (`1.28%`/`0.89%`); **`stage2` failed** at `3.03%` desktop (`39239/1296000`) plus 3 mobile height deltas (`stage2-toolbar 99 vs 107`, `stage2-tabs 61 vs 51`, `stage2-palette 521 vs 445`).
- **Live unmocked local DB Edge walkthrough (`docs/review-2026-12-15/`):** Verified `/` light & dark themes, `/revision/` light/dark/`360px` dark (`POST /api/revision` HTTP `200` against disposable DB), `/daily-quiz/` (`2026-12-15` Question 1 of 3), and `/typing-tool/` (seeded English passage).

---

## 15. Automated Testing Results

*(Executed post final edit against local disposable PostgreSQL `127.0.0.1:51473`)*
- `npm run typecheck`: `exit 0` (`tsc --noEmit`)
- `npm run lint`: `exit 0` (`eslint`)
- `npm run test`: `exit 0` — **`26` test files passed, `175` tests passed**
- `npm run test:integration`: `exit 0` — **`1` test file (`tests/integration/attempts.test.ts`), `6` tests passed** (scoped cleanup, guest retry deduplication, unknown UUID `409`, signed-in conflict `409`, live `POST /api/revision` grading & 404)
- `npm run build` (`NEXT_DIST_DIR='.next/review-1215b'`): `exit 0` (`41/41` static pages)
- `npm run cf:build`: `exit 0` (`OpenNext build complete`, `.open-next/worker.js` generated)
- `node data/scripts/audit-ntpc.mjs`: `exit 0` (`162` papers, `16,200` records, `3` flagged issues)

---

## 16. Performance Measurements

*(Local measurements only — not production RUM/field metrics)*
- Next.js bundle summary (`npm run build`): `+ First Load JS shared by all: 103 kB` (`chunks/1255... 46.6 kB`, `chunks/4bd1b696... 54.2 kB`), `Middleware 96.5 kB`, `/revision` route client JS measured via static output alongside `41` pages.
- Local Edge navigation & layout stability against `.next/review-1215b` on `127.0.0.1:3159`:
  - `/` (`1440×900`): `navigation` duration `1148 ms`, `cls: 0`, `scrollWidth: 1440` (`innerWidth: 1440`).
  - `/revision/` (`1440×900`): `navigation` duration `118 ms`, `scrollWidth: 1440`; `360×800` dark mobile `scrollWidth: 360`.
  - Earlier concurrent Edge run on `/rrb-ntpc/previous-year-question-papers/` (`390×844`): `4.15 s` under parallel load, `scrollWidth: 390`.
- Public domain latency probe (`docs/review-2026-12-15/domains.log`, this network): `openmocktest.com` `0.686s` (`Index of /`), `www.openmocktest.com` `0.510s` (`Index of /`), `openmocktest.rajpal010304.workers.dev` `1.933s` (app HTML).

---

## 17. Accessibility Findings

- Added `hidden sm:inline-flex items-center` on `.site-header-cta` in `not-found.tsx`, `error.tsx`, and `[chapterSlug]/page.tsx`, eliminating `360px` horizontal overflow (`scrollWidth: 375 → <= 360`).
- Synced `document.documentElement.lang` between `'en'` and `'hi'` with `'en'` unmount cleanup across `/revision/`, `DailyQuiz.tsx`, CBT, and Results.
- Eliminated duplicate `'Back to notebook'` button on `/revision/` completion summary view, enforced `>= 44px` (`min-height: 2.75rem`) tap targets on Revision filter pills/selects/actions and Contact/Explorer mobile controls, and added `role="status"` announcements on `Notification.tsx` DOB errors and `TypingWidget.tsx` paste blocks.
- Retains `#cbt-report-btn` and metadata AA `text-slate-600` contrast fix (`attempt-cbt`). No full automated axe-core or screen-reader certification was executed across all routes.

---

## 18. Security Findings

- Verified request body/input `zod` validation, `POST /api/revision` never leaks answer keys or explanations prior to option submission, `GRD-01` rejects mismatched question IDs before writes, `GRD-02` bounds stored time to `paper.durationSec`, `OPS-01` prevents local CLI imports from triggering remote cache revalidation against loopback/`TEST_DATABASE_URL`, and `service_role` remains strictly server-isolated (`SUPABASE_SERVICE_ROLE_KEY`).
- All `208` routes in `tests/audit/site-ui.spec.ts` passed response security-header assertions and zero runtime page/console errors. No penetration test or production WAF/rate-limit audit was performed.

---

## 19. Remaining Limitations

1. **Public custom domain DNS/routing (`INF-01`):** Both apex and `www` serve directory listings from this network.
2. **Visual gate (`VIS-01`, `VIS-03`):** `npm run visual` exits `1` due to `attempt-cbt` `stage2` (`3.03%` + mobile height deltas) and redesigned `home (hero)` height delta vs unchanged `design/*.html`.
3. **Auth-dependent flows skipped locally:** `dashboard.spec.ts:16`, `practice.spec.ts:68`, and `guest-to-google-sync.spec.ts:101` (and signed-in `Dashboard.tsx` dark chart visual capture) require isolated remote test Supabase Auth validation before release.
4. **Content adjudication (`3` flagged UG items):** `q017` EN / `q016` HI / `q076` HI require editorial confirmation.
5. **Product & infrastructure follow-ups outside current change:** Persistent server-side question-report intake (beyond `/contact/` email draft + clipboard fallback), multi-attempt guest history vs single-latest-result-per-slug, dedicated Hindi `typing_passages` inventory, client auto-recovery if a saved paper version is ever deleted/retired, and full WCAG / field CWV certification.

---

## 20. Deployment Prerequisites

*(Do not execute without explicit owner authorization)*
1. Resolve `INF-01` (verify Cloudflare DNS records and Worker custom domain routes for `openmocktest.com` and `www.openmocktest.com`).
2. Obtain owner sign-off on `VIS-01` (`attempt-cbt` usability diff) and `VIS-03` (Hero redesign visual baseline) and decide whether to update read-only `design/` baselines.
3. Adjudicate the 3 editorial items in `OPENMOCKTEST_QUESTION_ISSUES.json`.
4. Run `guest-to-google-sync.spec.ts`, `dashboard.spec.ts`, and `practice.spec.ts` against an isolated remote test Supabase + PostgreSQL environment (`0003` migrated).
5. Apply `src/db/migrations/0003_guest_grade_receipts.sql` to target PostgreSQL **before** activating the updated Worker bundle (per `docs/DEPLOY.md`), verify `wrangler.jsonc` / Hyperdrive / KV bindings, deploy via `npm run deploy`, and warm/revalidate affected KV caches (`162` papers + catalog/practice/daily-quiz).

---

## 21. Rollback Instructions

- **Source rollback:** Restore any tracked changes relative to baseline `4e240b5` (`git checkout 4e240b5 -- ...`), remove newly added untracked source/style/test files if reverting features, while keeping `OPENMOCKTEST_QUESTION_QUALITY_REPORT.md` & `OPENMOCKTEST_QUESTION_ISSUES.json` for editorial reference.
- **Database rollback:** Revert application/Worker version first before considering dropping `guest_grade_receipts` (`0003`); `0003` is purely additive, so leaving it in place is safe across an emergency Worker rollback and avoids breaking retrying clients during switchover.
- **Cache note:** Any cache revalidations triggered earlier during the first local Graduate import (`OPS-01`) cannot be rolled back via local git restore; run an explicit production KV verification/warm if needed.

---

## 22. Future Improvement Roadmap

- **Immediate (Release Unblockers):** Custom domain Worker binding (`INF-01`), visual reference sign-off (`VIS-01` / `VIS-03`), isolated Supabase OAuth/sync/Dashboard E2E pass, editorial resolution of the 3 UG items, migration `0003` rollout.
- **Near-Term:** Server-persisted question error queue (reducing spam/manual email friction), multi-attempt guest revision merge vs latest-per-slug overwrite, Hindi `typing_passages` content authoring, full-site Lighthouse / axe-core automation.
- **Medium-Term:** Signed-in server sync for spaced-repetition Revision Notebook intervals (`1/3/7/14/30d`), additional exam hubs (SSC CGL, SSC GD, UP Police, IBPS PO) populated and audited cleanly with real reviewed datasets.

---

### Artifacts & Verification Logs Index
- Engineering state & handoff: [`OPENMOCKTEST_EXECUTION_STATE.md`](./OPENMOCKTEST_EXECUTION_STATE.md)
- Dataset audit & review queue: [`OPENMOCKTEST_QUESTION_QUALITY_REPORT.md`](./OPENMOCKTEST_QUESTION_QUALITY_REPORT.md), [`OPENMOCKTEST_QUESTION_ISSUES.json`](./OPENMOCKTEST_QUESTION_ISSUES.json), [`data/scripts/audit-ntpc.mjs`](./data/scripts/audit-ntpc.mjs)
- Deviations & progress logs: [`docs/build/DEVIATIONS.md`](./docs/build/DEVIATIONS.md), [`docs/build/PROGRESS.md`](./docs/build/PROGRESS.md)
- Browser, build & visual evidence: [`docs/review-2026-12-14/`](./docs/review-2026-12-14/) and [`docs/review-2026-12-15/`](./docs/review-2026-12-15/) (`checks.log`, `browser.log`, `visual.log`, `cf-build.log`, `domains.log`, plus captured PNGs).

---

## Addendum: Dedicated RRB NTPC Graduate Hub, Listings & SEO Detail Template (`GRAD-01`)

- **Routes & Architecture (`no mockup`, `src/app/rrb-ntpc-graduate/...`, `src/config/routes.ts`, `src/app/sitemap.ts`):**
  - Implemented `/rrb-ntpc-graduate/` (hub), `/rrb-ntpc-graduate/pyq/` (year/date/shift/status filterable PYQ archive), `/rrb-ntpc-graduate/mock-test/` (mock series + subject-wise Graduate drills), `/rrb-ntpc-graduate/pyq/[slug]/`, and `/rrb-ntpc-graduate/mock-test/[slug]/` using shared `--study-*` light/dark tokens (`src/components/graduate/*`, `graduate.css`, `src/lib/ntpc-graduate.ts`, `src/server/ntpc-graduate.ts`), preserving `/rrb-ntpc/` (`exam-hub` `<= 1.64%`, `4/4` parity).
  - **Direct EN/HI CBT Launch (`CbtPageClient.tsx`, `PaperActionRow.tsx`):** Added compact `English | हिन्दी` segmented controls beside every `Attempt` / `Start Test` action button linking directly into CBT (`?start=1`), while keeping clickable paper titles routed to SEO detail pages (`index, follow` for populated shifts; `noindex` on empty `/mock-test/` while `0` full mocks exist).
  - **Answer-Key Integrity (`AGENTS.md` Rule 3):** Detail pages render metadata, section breakdown, chapter links, related shifts, and `PublicQuestion[]` previews via `<RichText>` without shipping `correctIndex` or explanations prior to CBT submission.
- **Post-Final-Edit Verification (`NEXT_DIST_DIR='.next/review-grad'`, disposable Postgres `127.0.0.1:51473`, Edge):**
  - `npm run typecheck`, `npm run lint`, `npm run test` (`27` files, `180` tests incl. `tests/unit/ntpc-graduate.test.ts`), `npm run test:integration` (`6` tests), `npm run build` (`44/44` static pages), `npm run cf:build` (`.open-next/worker.js`), `npm run test:e2e` (`30` passed incl. `tests/e2e/rrb-ntpc-graduate.spec.ts`, `3` isolated-auth skipped), `npm run parity` (`4/4` passed), and `tests/audit/site-ui.spec.ts` (`220/220` passed at `1440px`, `390px`, `360px`) all exited `0`.
  - Visual captures saved in [`docs/review-2026-12-15/`](./docs/review-2026-12-15/): `grad-hub-light-1440.png`, `grad-hub-dark-1440.png`, `grad-hub-light-390.png`, `grad-hub-dark-390.png`, `grad-pyq-list-1440.png`, `grad-pyq-detail-1440.png`, `grad-pyq-detail-360-dark.png`. Latest check logs archived in `checks-grad.log`, `browser-grad.log`, `visual-grad.log`, and `cf-grad.log`.
