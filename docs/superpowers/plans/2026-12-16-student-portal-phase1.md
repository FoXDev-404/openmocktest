# Student Portal Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the dashboard's top tabs with a student-portal shell and rebuild `/dashboard/` plus a new `/dashboard/tests/` page to the owner's mockups.

**Architecture:** Server-rendered shell (`Dashboard`) with a rail, a new `Overview` server component fed by extended `loadDashboard`, and three small client islands (score-trend range select, sign-out, and the shared table's links stay server). Metrics are pure functions in `src/lib/dashboard-metrics.ts` with unit tests; no new dependencies, no migrations.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3.4, zod, lucide-react, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-student-portal-phase1-design.md`

## Global Constraints

- All copy through `src/lib/i18n.ts` (`dashboardCopy`), EN + HI, no hard-coded strings.
- No `any`, no `@ts-ignore`, no non-null `!` on external data.
- No new dependencies. No DB writes. No migrations.
- Public pages stay static; dashboard stays `noindex` and middleware-protected.
- Every number shown is derived from `test_attempts` / `chapter_summary_json` / published catalog counts. No sample data, no placeholder copy.
- Mock-only labels ("Illustrative student data", "Design prototype", "demo", "All design pages") never ship.
- 44px minimum touch targets, visible focus, `aria-current="page"` on the active rail item.
- Dark mode only through existing tokens (`bg-white`, `bg-slate-50`, `bg-blue-50`, `text-slate-*`, `border-slate-*`).

## Review Focus

- Attempt with zero answered questions: stats, streak and subject rows must not divide by zero or render `NaN`.
- Attempts from different exams/languages: base-slug normalization and subject names must not merge two exams into one wrong row.
- IST midnight: a late-evening UTC attempt must count on the correct IST day; streak must accept today or yesterday.
- Empty account: no attempts means no chart, no subject rows, no streak, no crash.
- Long Hindi labels / 360px: rail pills, stat subtitles and table headers must not overflow.

---

### Task 1: Pure dashboard metrics

**Files:**
- Create: `src/lib/dashboard-metrics.ts`
- Test: `tests/unit/dashboard-metrics.test.ts`

**Interfaces:**
- Produces: `istDate(iso: string): string`, `studyStreak(dates: readonly string[], todayIso: string): number`, `bestStreak(dates: readonly string[]): number`, `averageAccuracy(values: readonly number[], limit: number): number | null`, `subjectAccuracy(rows: readonly SubjectInput[]): SubjectRow[]` with `SubjectInput = { sectionCode: string; right: number; attempted: number }`, `SubjectRow = { sectionCode: string; right: number; attempted: number; accuracy: number }`, `baseTestSlug(slug: string): string`, `coveragePercent(attempted: readonly string[], published: number): number | null`.

- [ ] Step 1: Write failing tests for IST date, streak today/yesterday/gap/empty/best, average (limit, empty), subject accuracy (zero attempted, rounding), base slug, coverage (zero published).
- [ ] Step 2: Run `npx vitest run tests/unit/dashboard-metrics.test.ts` — expect module-not-found.
- [ ] Step 3: Implement the functions (`Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })`, unique sorted dates, backward walk, round to one decimal).
- [ ] Step 4: Re-run — expect pass.
- [ ] Step 5: Commit.

### Task 2: Server data, route, My Tests view

**Files:**
- Modify: `src/config/routes.ts`, `src/server/dashboard-pages.ts`
- Create: `src/app/dashboard/tests/page.tsx`

**Interfaces:**
- Consumes: metrics from Task 1.
- Produces: `ROUTES.dashboardTests`, `loadDashboard('tests')`, and dashboard data additions `questionsPractised: number`, `avgAccuracy: number | null`, `streak: number`, `bestStreak: number`, `subjects: { code: string; nameEn: string; nameHi: string; attempted: number; accuracy: number }[]`, `coverage: { attempted: number; published: number; percent: number } | null`, `targetExam: { slug: string; name: string } | null`, `thisWeek: number`.

- [ ] Step 1: Extend the attempt select/schema with `correct`, `wrong`, `unattempted`, `accuracy`, `chapter_summary_json`, `mock_tests.exam_id`.
- [ ] Step 2: Add section/exam lookups via `withDb` (`examSections`, `exams`) and compute the fields above; `'tests'` returns `{ view, profile, attempts }` with `compareAttempts`.
- [ ] Step 3: Add the route + page (`loadDashboard('tests')`).
- [ ] Step 4: `npm run typecheck` — expect 0.
- [ ] Step 5: Commit.

### Task 3: Copy

**Files:**
- Modify: `src/lib/i18n.ts`, `tests/unit/login-copy.test.ts` (only if the copied key list tracks dashboard keys; it does not — no change).

- [ ] Step 1: Add the EN keys and matching HI keys listed in the design (welcome, target exam, coverage, stats, trend range, subjects, table headers, right-rail cards, rail labels `myTests`/`progress`/`myExams`/`logOut`/`explore`/`account`/`preparation`/`personalWorkspace`).
- [ ] Step 2: `npm run typecheck` — expect 0 (HI parity is type-enforced).
- [ ] Step 3: Commit.

### Task 4: Rail, sign-out, shell

**Files:**
- Create: `src/components/dashboard/DashboardSidebar.tsx`, `src/components/dashboard/SignOutButton.tsx`
- Modify: `src/components/dashboard/Dashboard.tsx`

- [ ] Step 1: Build the rail (desktop aside + mobile scroll pills, active state from `data.view`, `aria-current`, lucide icons, user card).
- [ ] Step 2: Build `SignOutButton` (`browserClient().auth.signOut()` then `window.location.assign(ROUTES.home)`, disabled while busy, error text via `dashboardCopy`).
- [ ] Step 3: Replace the tab nav with `DashboardSidebar` in the shared shell; keep bookmarks/weak-chapters/settings views unchanged.
- [ ] Step 4: `npm run typecheck`, `npm run lint` — expect 0 errors.
- [ ] Step 5: Commit.

### Task 5: Overview + trend + table

**Files:**
- Create: `src/components/dashboard/Overview.tsx`, `src/components/dashboard/ScoreTrend.tsx`, `src/components/dashboard/AttemptsTable.tsx`
- Modify: `src/components/dashboard/Dashboard.tsx`

- [ ] Step 1: `ScoreTrend` client component: bars for selected range (7/14/all), value + IST date labels, `<title>`-free SVG with `aria-label`, brand highlight on the newest bar.
- [ ] Step 2: `AttemptsTable` server component: `Test / Date / Score / Accuracy / action`, mobile stacked cards, `limit` prop.
- [ ] Step 3: `Overview`: welcome row + date, target-exam card (coverage bar, Change exam → settings), four tiles, trend, subject rows with bars + Details → Progress, recent attempts (3) + View all → `/dashboard/tests/`, right rail (continue preparation from newest attempt, quick practice links, this week, focus area).
- [ ] Step 4: `npm run typecheck`, `npm run lint`, `npx vitest run tests/unit` — all pass.
- [ ] Step 5: Commit.

### Task 6: Verify, screenshot, document

- [ ] Step 1: `NEXT_BUILD_CONCURRENCY=1 npm run build` — exit 0.
- [ ] Step 2: Production login + dashboard e2e (`PLAYWRIGHT_PRODUCTION=1 npx playwright test tests/e2e/login.spec.ts`); dashboard isolated test requires the fixture build.
- [ ] Step 3: `npm run parity` (3 passed, 1 skipped) and `visual: home` (only pre-existing band mismatches).
- [ ] Step 4: Captures 1440x900 and 390x844 light/dark with the fake-Supabase preview; fix overflow.
- [ ] Step 5: Log deviations + PROGRESS entry, commit.
