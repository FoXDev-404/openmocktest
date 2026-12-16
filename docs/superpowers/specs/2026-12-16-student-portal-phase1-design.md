# Student portal — Phase 1: shell, dashboard, My Tests

Date: 2026-12-16
Owner-approved direction: `C:\Users\rajpa\Downloads\OpenMockTest.com UI Showcase Board.png` panel 1 + the detailed dashboard mockup (`image.png`, 1350x1210). The detailed image is the source of truth for the dashboard layout; the showcase board sets the shell for the remaining pages.

## Intent

The signed-in area currently reads as a settings page: four text tabs, three stat cards, a line chart and an attempt list. Make it a student portal: persistent left rail, a landing page that answers "where does my preparation stand", and a real attempt history. Guest-first stays untouched — every public page keeps working without sign-in.

## Scope (this phase)

1. Dashboard shell: left rail replaces the top tabs on all dashboard views (dashboard, my tests, bookmarks, weak chapters, settings). Mobile: horizontal scrollable pill nav (no drawer).
2. Dashboard landing rebuilt to the detailed mockup: welcome row + IST date, target-exam card with coverage, four stat tiles, score-trend bars (7/14/all), subject accuracy, recent attempts table, right rail (continue preparation, quick practice, this week, focus area).
3. New `/dashboard/tests/` (My Tests): full attempt history, newest first, with result links; target for "View all".
4. Real sign-out control in the rail.

## Non-goals

- Reports/Analytics page (Phase 2), bookmark table (Phase 2), settings tabs + mobile number (Phase 3), PYQ listing reskin (Phase 4), result report tabs (Phase 5), CBT runner (not planned; full-screen exam mode stays).
- No new dependencies, no DB migrations in Phase 1.
- No mock-only copy: "Illustrative student data", "Design prototype · Sample data", "Sign out (demo)", "All design pages", sample numbers, bell icon.

## Approaches

- **A (chosen):** server-render the shell and dashboard; extend `loadDashboard` with the extra attempt fields and derive metrics in pure functions. Small client islands: score-trend range select, sign-out.
- B: client-fetch `/api/dashboard/summary` — flash of empty state, weaker SEO/noindex handling, more request work. Rejected.
- C: reskin the existing tab layout only — fails the mockup's rail and right rail. Rejected.

## Data and metric definitions

Attempt select gains `chapter_summary_json`, `correct`, `wrong`, `unattempted`, `accuracy` and `mock_tests.exam_id` (existing fields kept). All values are real; nothing is seeded.

- **Tests attempted:** number of saved attempts (`data.count`).
- **Questions practised:** sum of `attempted` across every `chapter_summary_json` entry (repeat attempts count, as practised questions).
- **Avg. score:** mean `accuracy` over the newest 10 attempts; `—` when empty.
- **Study streak:** current consecutive IST days ending today/yesterday with at least one attempt; subtitle shows the best streak from all attempt dates.
- **Coverage:** distinct attempted base test slugs (language suffix stripped) for the target exam divided by published `mocks + shifts` for that public exam slug (`getExamPublishedCounts`). If the target exam is unset, coverage shows attempts only and no percentage.
- **Score trend:** newest 7 attempts by default; client select 7/14/all. Bars labelled with accuracy and IST date. No `<title>` inside SVG (React 19 hoists it and breaks hydration); use `aria-label` on the chart and `<text>` labels.
- **Subject accuracy:** `right / attempted` summed by `sectionCode` across chapter summaries; labels resolved from `exam_sections` for the involved exam IDs (server-only, cached per request). Sections with zero attempts are hidden. "Details" links to Progress.
- **Focus area:** lowest subject accuracy with at least one attempt; "Revise bookmarks" links to `/dashboard/bookmarks/`.
- **Continue preparation:** newest attempt (title, date, score) with "View result" and "Retake test". There are no server-side in-progress attempts, so "Resume"/"12 of 100 visited" is not shipped (logged deviation).
- **This week:** attempts submitted in the last 7 days. No invented goal or Edit control (logged deviation).

## Routes and navigation

`ROUTES.dashboardTests = '/dashboard/tests/'` (noindex inherited from `src/app/dashboard/layout.tsx`, protected by the existing `/dashboard/:path*` middleware matcher).

Rail (Phase 1): Dashboard → `/dashboard/`, My tests → `/dashboard/tests/`, Bookmarks → `/dashboard/bookmarks/`, Progress → `/dashboard/weak-chapters/` (label Progress), My exams → `/mock-tests/`, Settings → `/dashboard/settings/`, Log out (button). Explore: Mock tests → `/mock-tests/`, PYQs → `/rrb-ntpc-graduate/pyq/`, Daily quiz → `/daily-quiz/`, Typing test → `/typing-tool/`.

Reports is intentionally absent until Phase 2 (no analytics page yet).

## Layout

- Page: `ResultHeader` (unchanged), then `lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]` with rail card and main column, then `ResultFooter`.
- Rail: user card (initials, display name, "Personal workspace"), section labels, active item uses `bg-blue-50 text-[var(--site-brand)]` (dark-mode remapped by `theme.css`), 44px minimum targets, `aria-current="page"`.
- Dashboard main: welcome row; exam card; 4 tiles (`sm:grid-cols-2 xl:grid-cols-4`); two-column chart + subject card; attempts table (`md:` table, stacked cards below) with right rail `xl:w-[22rem]`; right rail cards.
- Dark mode: existing tokens only (`bg-white`, `bg-slate-50`, `bg-blue-50`, `text-slate-*`, `border-slate-*`, `site-card`, `site-button`), all remapped in `src/app/theme.css`.

## Copy and tests

- All strings in `dashboardCopy` (`src/lib/i18n.ts`), EN + HI. No hard-coded English in components.
- Unit tests (TDD, RED first): `tests/unit/dashboard-metrics.test.ts` for streak (IST boundary, gap, none, best), average, subject accuracy, coverage, base-slug normalization.
- E2E: extend `tests/e2e/dashboard.spec.ts` isolated fixture (`chapter_summary_json`, `exam_id`) and assert rail, stats, subject rows, recent table, My Tests route.

## Verification

`typecheck`, `lint`, `test` (unit), `build` (`NEXT_BUILD_CONCURRENCY=1`), production-mode `tests/e2e/dashboard.spec.ts` + `login.spec.ts`, `npm run parity` (3 passed, 1 skipped), `visual: home` (pre-existing band-only mismatches). Screenshots at 1440x900 and 390x844, light + dark, in `qa-audit/evidence/dashboard-review/`.

## Deviations to log

Image-only mockup (outside `design/`); rail is 16rem not the mockup's uniform panel; Reports deferred; in-progress/resume and weekly-goal-edit omitted; bell omitted; "Completed" tile replaced by Questions practised; footer stays `ResultFooter`; mobile uses pills instead of the rail.
