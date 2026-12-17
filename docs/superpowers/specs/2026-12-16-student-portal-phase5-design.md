# Student portal — Phase 5: Result / Performance Report detail

Date: 2026-12-16
Source of truth: `OpenMockTest.com UI Showcase Board.png` panel 4 (Result / Performance Report), plus the shared rail.
Builds on: `docs/superpowers/specs/2026-12-16-student-portal-phase1-design.md` through Phase 4.
Owner approved approach B and the recommended calls on 2026-12-16 ("do as you wish"): a new signed-in portal route `/dashboard/reports/[attemptId]/` instead of changing the public `/result/[testSlug]/` page.

## Intent

Phases 1–4 delivered the signed-in portal shell, Dashboard, My Tests, Progress & Analytics, Bookmarks, Profile & Settings and the PYQ listing reskin. Phase 5 adds the signed-in report detail view shown in panel 4: a title row with the real test title, attempt timestamp, test-type label and `Completed` pill; three tabs (`Result & Analysis`, `Question Review`, `Solutions`); four KPI cards; a Performance Overview table and a Subject-wise Time Analysis table; and two actions (`Review Questions`, `Download Result (PDF)`).

The report is loaded server-side for the signed-in owner only. `/result/[testSlug]/` stays untouched so guest-first results, the marketing fixture and the `result` parity/visual harness are unaffected. Dashboard and My Tests attempt links now open the portal report.

## Scope

1. **Route and access:**
   - New route `src/app/dashboard/reports/[attemptId]/page.tsx` (`noindex, nofollow` inherited from `src/app/dashboard/layout.tsx`).
   - `reportPath(attemptId)` in `src/config/routes.ts` → `/dashboard/reports/<encoded id>/`.
   - `loadDashboardReport(attemptId)` in `src/server/dashboard-report.ts`:
     - `requireUser()`; guests redirect to `/login/?next=<encoded report path>`.
     - Invalid UUID → `notFound()`.
     - `buildDashboardReport(userId, attemptId, dbOverride?)` runs inside one `withDb`: `getUserAttemptById` → `loadPublishedPaperFromDb(result.testSlug)` → profile row (`display_name`, `preferred_lang`), strictly sequential for the `max:1` Supabase pooler. Missing attempt, attempt owned by another user, unpublished test (`getUserAttemptById` not ok or paper null) → `notFound()`; profile row missing → throws `Profile unavailable` (same as `loadDashboard`).
     - Returns `{ view: 'report', profile: { display_name, preferred_lang }, report: { attemptId, attemptNo, submittedAt, result, test, sections, previews } }`.
   - `DashboardData` becomes `loadDashboard`'s union plus `DashboardReportData`; `Dashboard` renders `<ReportView data={data} lang={lang} />` for `view === 'report'`, reusing the portal shell (header/footer/language override).
   - `DashboardSidebar` `ACTIVE_HREF` maps `report` → `ROUTES.dashboardProgress` so the **Reports** rail item (and mobile pill) is active on report pages. Sidebar mobile nav and aside get `no-print`.
   - `toClientAttempt` in `src/server/dashboard-pages.ts` points `resultHref` at `reportPath(row.id)` (`resultPath` import removed if unused).

2. **Pure report helpers (`src/lib/attempt-report.ts`):**
   - `REPORT_TABS = ['result', 'review', 'solutions'] as const`, `ReportTab`.
   - `buildReportSubjects(solutions, sections)` → `{ subjects: ReportSubject[], hasTiming: boolean }`, grouping `SolutionQuestion[]` by `sectionCode`:
     - `total` = questions in section; `correct` = `selectedIndex === correctIndex`; `attempted` = `selectedIndex` is 0–3; `accuracy` = `correct / attempted × 100` rounded to 1 decimal, `null` when nothing was attempted.
     - `timeSpentSec` = sum of numeric `timeSpentSec` values per section (0 when missing); `hasTiming` = any finite numeric `timeSpentSec`.
     - Rows follow the exam `sections` `sortOrder`; section codes missing from `sections` follow, sorted by code. Labels `nameEn` / `nameHi` come from `sections`, else `null` (component falls back to `partLabel(lang, code)`).
   - `buildReportKpis({ score, totalMarks, accuracy, attempted, percentile, timeTakenSec })` → always four cards in order: `score`, `accuracy`, `percentile` **or** `time` (real `percentile !== null` → percentile; otherwise time taken), `band` via `scoreBand(score, totalMarks)`.
   - `reportBandKey(band)`: `high → reportBandHigh`, `mid → reportBandMid`, `low → reportBandLow`.
   - `reportKindKey(kind)`: `full → reportKindMock`, `subject → reportKindSubject`, `pyq_shift → reportKindPyqShift`, `pyq_subject → reportKindPyqSubject`, `pyq_chapter → reportKindPyqChapter`. Test type always derives from the real `TestSummary.kind` (never a hard-coded "Mock Test").
   - `reportTitle(test, lang)`: localized title, prefixed with the localized exam name when the title does not already start with either exam name.
   - `formatReportPercent(value)`: `78%`, `85.3%` (one decimal max), `—` for non-finite.
   - `formatReportMinutes(seconds)`: rounded whole minutes, 0 for non-positive/non-finite.
   - `formatReportTimestamp(iso, lang)`: IST timestamp like `16 Mar 2026, 10:24 am IST` (localized date for `hi`), `—` for invalid input. Logged deviation vs mockup's `10.24 AM`.

3. **Copy (`dashboardCopy` EN + HI):**
   `reportCompleted`, `reportAttemptedOn`, `reportTestType`, `reportTabs`, `reportTabResult`, `reportTabReview`, `reportTabSolutions`, `reportYourScore`, `reportPercentile`, `reportBandHigh`, `reportBandMid`, `reportBandLow`, `reportPerformanceTitle`, `reportColCorrectTotal`, `reportTimeTitle`, `reportMinUnit`, `reportReviewQuestions`, `reportDownloadPdf`, `reportSolutionsIntro`, `reportKindMock`, `reportKindSubject`, `reportKindPyqShift`, `reportKindPyqSubject`, `reportKindPyqChapter`.
   Reused keys: `accuracyShort`, `subject`, `overall`, `totalTime`, `kpiTime`, `totalTime`, global `t(lang, 'solTitle')`, `t(lang, 'correctAnswer')`, `t(lang, 'btnYtShort')`.
   Band labels stay positive: `Good Performance` / `Steady Performance` / `Keep Practising` (HI equivalents).

4. **Report UI (`src/components/dashboard/`):**
   - `ReportView.tsx` (client): owns active tab state (`'result'` default) and toast state.
     - Header card: `<h1>` real report title; meta line `Attempted on: <timestamp> | Test Type: <kind label>`; emerald `Completed` pill.
     - Tab bar `role="tablist"` with `aria-label`, three buttons `role="tab"` (`id="report-tab-<key>"`, `aria-selected`, `aria-controls="report-panel-<key>"`), blue underline on the active tab, `no-print`.
     - Single `role="tabpanel"` renders only the active tab (so printing prints the active tab).
     - Result tab: `ReportResultTab`; Review tab: existing `QuestionReview` with `solutions={result.solutions}`, `authenticated`, `test`, `lang`, `onToast`; Solutions tab: `ReportSolutionsTab`.
     - Fixed toast container (`no-print`, `aria-live="polite"`) mirroring `ResultCoreView`.
   - `ReportResultTab.tsx`:
     - Four KPI cards (`site-card`): score (`formatMarkNumber(score) / formatMarkNumber(totalMarks)`, emerald), accuracy (`formatReportPercent` or `—` when nothing attempted), percentile (`${percentile.toFixed(1)}%ile`, consistent with `/result/`) **or** Time Taken (`formatDuration(timeTakenSec)`) when `percentile === null`, and the positive band card with `Medal`/`TrendingUp`/`Target` icon and emerald/amber/rose tokens. No fake rank.
     - `Performance Overview` card: `table` with `caption` (`sr-only`), columns `Subject`, `Correct / Total`, `Accuracy`; one row per subject (`{correct} / {total}` + accuracy pill emerald ≥80, amber ≥65, rose below, `—` when null); highlighted `Overall` footer row (`result.correct / totalQuestions`, accuracy pill from `result.accuracy` or `—` when `attempted === 0`). `totalQuestions = result.correct + result.wrong + result.unattempted || test.totalQuestions`.
     - `Subject-wise Time Analysis` card: columns `Subject`, `Time Taken`; rows show `<n> min` (`formatReportMinutes` + `reportMinUnit`), or `—` for all rows when `hasTiming` is false; highlighted footer row `Total Time` with `<taken> min / <duration> min` from `result.timeTakenSec` and `test.durationSec`.
     - Action row (`no-print`, below the tables like the mockup): solid `Review Questions` button (search icon) switches to the Question Review tab; outlined `Download Result (PDF)` button (download icon) calls `window.print()`. Both `min-h-[44px]` on mobile.
     - Below the summary: existing `ChapterTable` (`onToast`) and `ResultDiagnostics` with `{ lang, test, result, sections, previews }`, inside the Result & Analysis tab.
   - `ReportSolutionsTab.tsx`: compact explanation list distinct from Question Review — `site-card` with heading `t(lang, 'solTitle')`, intro `reportSolutionsIntro`, and one compact card per solution: `Q.{n}`, part label, localized chapter name, `Correct Answer` + option letter + `RichText` correct option (localized options with fallback), sanitized `RichText` explanation when present (localized with fallback), optional `btnYtShort` link when `links.short` exists. No full question card, options list, status pill, bookmark or report controls.
   - Print: existing `@media print` `.no-print`; verified on header/footer (already `no-print`), sidebar/mobile rail (added), tab bar, action buttons, review filters and toast. Tables/cards use `print-break-avoid`.

5. **Files:**
   - Create: `src/lib/attempt-report.ts`, `src/server/dashboard-report.ts`, `src/app/dashboard/reports/[attemptId]/page.tsx`, `src/components/dashboard/ReportView.tsx`, `src/components/dashboard/ReportResultTab.tsx`, `src/components/dashboard/ReportSolutionsTab.tsx`, `tests/unit/attempt-report.test.ts`.
   - Modify: `src/config/routes.ts`, `src/lib/i18n.ts`, `src/components/dashboard/Dashboard.tsx`, `src/components/dashboard/DashboardSidebar.tsx`, `src/server/dashboard-pages.ts`, `tests/unit/dashboard-copy.test.ts`, `tests/unit/dashboard.test.ts`, `tests/e2e/dashboard.spec.ts`, `tests/integration/attempts.test.ts` (loader ownership coverage), `docs/build/DEVIATIONS.md`, `docs/build/PROGRESS.md`.

## Non-goals

- No changes to `/result/[testSlug]/`, `ResultCoreView`, `ResultPageClient`, guest result/parity/visual fixtures, or `/api/attempts/*` contracts.
- No new API routes, DB schema/migrations, dependencies, middleware changes or auth changes.
- No fake rank, percentile, dates, feedback text or demo rows; rank card is replaced by real percentile or time taken.
- No ads, social loop, UTM inspector, guest sync banner, Part D switch or PNG scorecard in the portal report (those stay on `/result/`).
- No server-side PDF generator; `Download Result (PDF)` uses browser print / Save as PDF.

## Verification

- TDD:
  - `tests/unit/attempt-report.test.ts`: subject aggregation (grouping, ordering, labels, attempted/accuracy null, time sums/hasTiming, unknown section fallback), KPI sequence (percentile present vs time fallback, band thresholds), band/kind key maps, title prefixing EN/HI, percent/minutes/timestamp formatting, `reportPath`.
  - `tests/unit/dashboard-copy.test.ts`: new keys present, non-empty and EN ≠ HI where translated.
  - `tests/unit/dashboard.test.ts`: SSR of `ReportResultTab`, `ReportSolutionsTab` and `ReportView` (title, meta, kind label, completed pill, tabs ARIA, 4 KPIs, percentile vs time fallback, subject rows, overall row, time footer, actions, correct option/explanation/video link, Hindi copy, no fake rank / no missing values).
  - `tests/integration/attempts.test.ts`: `buildDashboardReport` returns the owner's report, returns `null` for another user and a non-UUID id (runs when `TEST_DATABASE_URL` points at the disposable local Postgres).
  - `tests/e2e/dashboard.spec.ts`: dashboard attempt links now target `/dashboard/reports/<attemptId>/`; add a report path to guest redirect checks.
- Gates: `npm run typecheck` 0; `npm run lint` 0 errors; `npx vitest run tests/unit --maxWorkers=2` all pass; `npx playwright test --list` exits 0; `NEXT_BUILD_CONCURRENCY=1 NODE_OPTIONS=--max-old-space-size=1536 npm run build` exits 0 (report route dynamic).
- Local preview against disposable Postgres (`127.0.0.1:51473`, `DATABASE_URL` overridden; never production) + fake Supabase auth at 1440×900, 390×844 and 360×800 (light + dark, EN + HI): header/title/meta/status, tabs switch (Result & Analysis ↔ Question Review ↔ Solutions), KPIs (score/accuracy/percentile-or-time/band), tables and overall/total rows, Review Questions button switches tab, Download Result calls print (print media emulation hides chrome/tabs/actions and shows only active tab), Question Review renders, Solutions shows correct option/explanation/video link, zero horizontal overflow, zero page errors, zero console errors. Screenshots in `qa-audit/evidence/dashboard-phase5/`.

## Deviations to log in `docs/build/DEVIATIONS.md`

- Panel 4 is an image-only mockup (no `design/` HTML); parity/visual harnesses do not cover it.
- Mockup's `Rank` KPI (`1,246 out of 5,280`) has no backing data; replaced by real `percentile` when the histogram has enough attempts, else `Time Taken`. No fake rank ships.
- `Accuracy` uses the product definition (right / attempted) rather than mockup's right / total arithmetic; zero attempts shows `—`. Per-subject `Correct / Total` uses graded solution counts.
- `Download Result (PDF)` opens the browser print / Save-as-PDF dialog and prints the active tab; there is no server-side PDF file.
- `Solutions` tab is a compact correct-answer + explanation + short-video list, distinct from `Question Review` (full question cards with collapsed solutions, bookmarks, reports).
- Mockup title `RRB NTPC Graduate – Mock Test 05` is replaced by the real test title (localized, exam-prefixed when needed) and real kind label (`Mock Test`, `Subject Test`, `Previous Year Paper`, `PYQ Subject Paper`, `Chapter Practice`).
- Timestamp format is `16 Mar 2026, 10:24 am IST` (IST explicit, localized date in Hindi) vs mockup `10.24 AM`.
- Portal report omits ads, social loop, UTM inspector, guest sync banner, Part D switch and PNG scorecard — all remain on the public `/result/` page.
- Chapter table and diagnostics sit below the summary in the `Result & Analysis` tab; error case (unknown/other user's attempt) renders the standard 404.
