# Student Portal Phase 5 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add the signed-in portal report detail at `/dashboard/reports/[attemptId]/` matching showcase panel 4: real title/meta/status header, three tabs (`Result & Analysis`, `Question Review`, `Solutions`), four real KPI cards (score, accuracy, percentile-or-time, positive band), Performance Overview and Subject-wise Time Analysis tables, `Review Questions` (tab switch) and `Download Result (PDF)` (print) actions, plus `ChapterTable`/`ResultDiagnostics` under the summary; repoint dashboard attempt links to it.

**Architecture:** Pure aggregation/formatting helpers in `src/lib/attempt-report.ts`; `reportPath` in `src/config/routes.ts`; owner-scoped loader `loadDashboardReport`/`buildDashboardReport` in `src/server/dashboard-report.ts` (single `withDb`, sequential queries); route `src/app/dashboard/reports/[attemptId]/page.tsx` renders `<Dashboard data={...} />`; `DashboardData` union gains `DashboardReportData` and `Dashboard` renders `ReportView`; UI split into `ReportView`, `ReportResultTab`, `ReportSolutionsTab` reusing `QuestionReview`, `ChapterTable`, `ResultDiagnostics`, `RichText`. Copy lives in `dashboardCopy` EN + HI. No new APIs, schema, dependencies, or changes to `/result/[testSlug]/`.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3.4, lucide-react, drizzle/postgres.js, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-student-portal-phase5-design.md`

## Global Constraints

- Guest-first unchanged: `/result/` untouched; portal report requires sign-in and is `noindex, nofollow` (dashboard layout).
- Owner-only data: `getUserAttemptById(userId, attemptId)` only; another user's attempt or unknown id → `notFound()`; no answer-key leak on public routes (report is server-rendered for the owner only, same as `/result/`).
- All visible strings from `dashboardCopy` / `t(lang, key)`; EN + HI parity, no hard-coded visible English.
- Real data only: no fake rank, no placeholder subjects, no `TODO`/mock data. Percentile only from `result.percentile`; band from `scoreBand(score, totalMarks)`.
- Strict TypeScript: no `any`, no `@ts-ignore`, no non-null `!` on external data.
- Sequential DB queries inside one `withDb` for the `max:1` pooler (`getUserAttemptById` → `loadPublishedPaperFromDb` → profile).
- Zero horizontal overflow at 360/390/1440 px; 44 px mobile touch targets; light + dark via existing tokens/theme.css remaps; focus-visible preserved; tabs use proper ARIA (`tablist`/`tab`/`tabpanel`).
- Print: `.no-print` on header/footer (existing), sidebar/mobile rail (add), tab bar, action buttons, review filters, toast; only active tab rendered.
- Never stage `qa-audit/`; never push or deploy; never run local previews against production `DATABASE_URL`.

## Review Focus

- Loader must never leak another user's attempt (returns null/notFound), must not break guests (redirect with `next` = report path), and must handle unpublished papers.
- Report tab switch must not duplicate Question Review content in Solutions; Solutions stays compact (correct option + explanation + optional short-video link).
- Percentile KPI must fall back to Time Taken when `result.percentile === null` (histogram < 30 attempts).
- Printing must hide portal chrome, tabs and buttons and show only the active tab.
- Repointing `resultHref` must update all affected tests/links; `Retake` links remain unchanged (`testPath`).
- `/result/` parity/visual fixtures must remain untouched.

---

### Task 1: Route helper and pure report helpers

**Files:**
- Modify: `src/config/routes.ts` (add `reportPath`)
- Create: `src/lib/attempt-report.ts`
- Test: `tests/unit/attempt-report.test.ts`

**Interfaces:**
- `reportPath(attemptId: string): string` → `/dashboard/reports/${segment(attemptId)}/`
- `REPORT_TABS = ['result', 'review', 'solutions'] as const`, `type ReportTab`
- `buildReportSubjects(solutions, sections): { subjects: ReportSubject[]; hasTiming: boolean }`
- `buildReportKpis({ score, totalMarks, accuracy, attempted, percentile, timeTakenSec }): ReportKpi[]`
- `reportBandKey(band): 'reportBandHigh' | 'reportBandMid' | 'reportBandLow'`
- `reportKindKey(kind): ReportKindCopyKey`
- `reportTitle(test, lang): string`
- `formatReportPercent(value): string`
- `formatReportMinutes(seconds): number`
- `formatReportTimestamp(iso, lang): string`

**Rules pinned:**
- `buildReportSubjects`: per section `total` counts solutions; `attempted` counts selected 0–3; `correct` counts `selectedIndex === correctIndex`; `accuracy = attempted ? round1(correct*100/attempted) : null`; `timeSpentSec` sums finite numeric values (missing → 0); `hasTiming` true iff any solution has finite numeric `timeSpentSec`; order by `sections.sortOrder` then unknown codes alphabetically; labels from section `nameEn`/`nameHi` or null.
- `buildReportKpis`: always `[score, accuracy, percentile|time, band]`; band via `scoreBand(score, totalMarks)` (high ≥ 75%, mid ≥ 56.25%, else low); percentile used when `percentile !== null`.
- `reportTitle`: prefixed with localized exam name unless title already starts with `examNameEn` or `examNameHi` (case-insensitive), separator ` – `.
- `formatReportPercent`: 1 decimal max, trailing `.0` removed, non-finite → `—`.
- `formatReportMinutes`: rounded whole minutes; non-positive/non-finite → 0.
- `formatReportTimestamp`: `16 Mar 2026, 10:24 am IST` EN; localized date for HI; invalid → `—`.

- [x] **Step 1:** Write failing `tests/unit/attempt-report.test.ts` covering the rules above plus `reportPath`.
- [x] **Step 2:** Run `npx vitest run tests/unit/attempt-report.test.ts` (expect module-not-found / missing export).
- [x] **Step 3:** Add `reportPath` and implement `src/lib/attempt-report.ts`.
- [x] **Step 4:** Re-run test; commit explicit paths (`src/config/routes.ts`, `src/lib/attempt-report.ts`, `tests/unit/attempt-report.test.ts`).

### Task 2: EN + HI report copy

**Files:**
- Modify: `src/lib/i18n.ts` (`dashboardCopy.en`, `dashboardCopy.hi`)
- Test: `tests/unit/dashboard-copy.test.ts`

**New keys:** `reportCompleted`, `reportAttemptedOn`, `reportTestType`, `reportTabs`, `reportTabResult`, `reportTabReview`, `reportTabSolutions`, `reportYourScore`, `reportPercentile`, `reportBandHigh`, `reportBandMid`, `reportBandLow`, `reportPerformanceTitle`, `reportColCorrectTotal`, `reportTimeTitle`, `reportMinUnit`, `reportReviewQuestions`, `reportDownloadPdf`, `reportSolutionsIntro`, `reportKindMock`, `reportKindSubject`, `reportKindPyqShift`, `reportKindPyqSubject`, `reportKindPyqChapter`.

- [x] **Step 1:** Add the new keys to `newKeys` in `tests/unit/dashboard-copy.test.ts`; run test (RED).
- [x] **Step 2:** Add EN + HI values to `dashboardCopy` (keeps equal key sets, non-empty, translations distinct).
- [x] **Step 3:** Run `npx vitest run tests/unit/dashboard-copy.test.ts`; commit explicit paths.

### Task 3: Server loader, route page, portal wiring, link repoint

**Files:**
- Create: `src/server/dashboard-report.ts`
- Create: `src/app/dashboard/reports/[attemptId]/page.tsx`
- Modify: `src/server/dashboard-pages.ts` (`resultHref` → `reportPath(row.id)`, remove unused `resultPath` import; `DashboardData` union includes `DashboardReportData`)
- Modify: `src/components/dashboard/Dashboard.tsx` (render `ReportView` for `view === 'report'`)
- Modify: `src/components/dashboard/DashboardSidebar.tsx` (`ACTIVE_HREF.report = ROUTES.dashboardProgress`; `no-print` on nav/aside)
- Test: `tests/integration/attempts.test.ts` (`buildDashboardReport` owner/other/invalid)

**Interfaces:**
- `buildDashboardReport(userId: string, attemptId: string, dbOverride?: DbClient): Promise<{ profile: ReportProfile; report: DashboardReport } | null>`
- `loadDashboardReport(attemptId: string): Promise<DashboardReportData>`
- `DashboardReportData = { view: 'report'; profile: ReportProfile; report: DashboardReport }`
- `DashboardReport = { attemptId; attemptNo; submittedAt; result: SubmitAttemptResponse; test: TestSummary; sections: ExamPatternSection[]; previews: ResultPreviews | undefined }`

- [x] **Step 1:** Write failing integration test for `buildDashboardReport` (owner report fields, other user → null, invalid UUID → null).
- [x] **Step 2:** Implement loader + route page + Dashboard/sidebar wiring + `resultHref` repoint.
- [x] **Step 3:** Typecheck; run integration test against disposable Postgres if available.

### Task 4: Report UI components and SSR tests

**Files:**
- Create: `src/components/dashboard/ReportView.tsx`
- Create: `src/components/dashboard/ReportResultTab.tsx`
- Create: `src/components/dashboard/ReportSolutionsTab.tsx`
- Test: `tests/unit/dashboard.test.ts` (SSR tests with `renderToStaticMarkup`)
- Modify: `docs/build/DEVIATIONS.md`, `docs/build/PROGRESS.md`

**Behavior pinned in spec §4.** SSR tests cover: title + kind label + attempted timestamp + Completed pill; tab roles/aria + labels; 4 KPI cards; percentile shown when present and Time Taken fallback when null; Performance Overview subject rows + Overall row + accuracy pills; Subject-wise Time Analysis rows + Total Time footer; `hasTiming=false` shows `—`; `Review Questions` and `Download Result (PDF)` buttons present; band labels for high/mid/low; Solutions tab correct answer + explanation + optional YT link and no question review cards; Hindi copy; no `Rank`/`You performed` fake text.

- [x] **Step 1:** Write failing SSR tests in `tests/unit/dashboard.test.ts` (import components → RED).
- [x] **Step 2:** Implement `ReportView`, `ReportResultTab`, `ReportSolutionsTab` and wire the Dashboard view (RED → GREEN).
- [x] **Step 3:** Run `npx vitest run tests/unit/dashboard.test.ts` and `typecheck`.

### Task 5: E2E updates, gates, preview, docs, commit

**Files:**
- Modify: `tests/e2e/dashboard.spec.ts` (result link expectation → `/dashboard/reports/<id>/`, guest redirect paths include a report path)
- Modify: `docs/build/DEVIATIONS.md`, `docs/build/PROGRESS.md`

- [x] **Step 1:** Update E2E assertions; `npx playwright test --list`.
- [x] **Step 2:** Gates: `npm run typecheck` 0; `npm run lint` 0 errors; `npx vitest run tests/unit --maxWorkers=2` all pass; `NEXT_BUILD_CONCURRENCY=1 NODE_OPTIONS=--max-old-space-size=1536 npm run build` 0.
- [x] **Step 3:** Local preview (fake Supabase auth + disposable local Postgres `127.0.0.1:51473`, `DATABASE_URL` override; seed one local attempt) via Playwright script in `qa-audit/tools/`, screenshots `qa-audit/evidence/dashboard-phase5/`: 1440×900 / 390×844 / 360×800 light + dark EN + HI, tab switching, KPIs, tables, Review Questions, print media emulation, overflow/error checks; fix failures.
- [x] **Step 4:** Append `PROGRESS.md` and `DEVIATIONS.md` entries, tick plan boxes, commit explicit tracked paths (never `qa-audit/`).
