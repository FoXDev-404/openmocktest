# Student portal — Phase 2: Bookmarks, Progress & Analytics

Date: 2026-12-16
Source of truth: `C:\Users\rajpa\Downloads\OpenMockTest.com UI Showcase Board.png` panels 5 (Bookmarks) and 6 (Progress & Analytics), plus the shared rail. Owner approved approach A and the listed calls ("do as you wish", 2026-12-16).
Builds on: `docs/superpowers/specs/2026-12-16-student-portal-phase1-design.md`.

## Intent

Phase 1 gave the signed-in area a portal shell, Dashboard and My Tests. Phase 2 makes the two remaining preparation pages real: a searchable Bookmarks table with question preview, and a Progress & Analytics page with overview, subject-wise, test-history and time tabs. The left rail is aligned with the showcase board.

## Scope

1. **Rail alignment** (`DashboardSidebar`): desktop rail matches the board order — Home, Dashboard, My Tests, Bookmarks, PYQs, Reports, Settings, Log out. Profile is deferred to Phase 3 (logged deviation). Phase 1's section headings and extra My exams / Explore groups are removed. Mobile pills: Dashboard, My Tests, Bookmarks, Reports, Settings + compact 44 px Log out.
2. **Reports = Progress & Analytics**, new route `ROUTES.dashboardProgress = '/dashboard/progress/'`, active rail item "Reports". `/dashboard/weak-chapters/` remains a protected URL that redirects to `/dashboard/progress/?tab=subject-wise`; `ROUTES.weakChapters` stays for old links. Overview's subject "Details" link goes to the Subject-wise tab.
3. **Bookmarks page** (panel 5): title + subtitle, search box, Subject filter, Test filter, table with checkbox / Q. No. / Question (Preview) / Subject / From Test / View; 5 rows per page; footer "Showing a–b of N bookmarked questions" + numbered pagination; selection with "Remove selected"; View opens an accessible dialog with the full question, options, editable note and Remove bookmark.
4. **Progress & Analytics page** (panel 6): title + subtitle, four deep-linkable tabs (`?tab=overview|subject-wise|test-history|time-analysis`, default Overview), and the content for each tab described below.

## Non-goals

- Profile & Settings tabs (Phase 3), PYQ listing reskin (Phase 4), Result report tabs (Phase 5), CBT runner.
- No new dependencies, no chart library, no DB migrations, no new API routes.
- No mock-only items: no bell, no sample counts, no fixed "20 tests", no fake percentages. Every number comes from the signed-in user's rows.

## Approaches

- **A (chosen):** new `/dashboard/progress/` page; tabs are server-rendered Links driven by a `?tab=` query param, so each request loads only that tab's data; bookmarks table is a client component over the rows the server already loads, with a native `<dialog>` preview. Metric rules live in pure, unit-tested helpers.
- B (rejected): reuse `/dashboard/weak-chapters/` as the Progress page with client-side tabs loading all data upfront — misleading URL, heavier payload (including `responses_json` on every tab).
- C (rejected): separate Reports and Progress pages — the board has one panel and it would duplicate the same data.

## Data

### Bookmarks

- `user_bookmarks` rows (`question_id`, `note`, newest first) via supabase-js as today; published question content via Drizzle (existing query).
- Paper metadata via one Drizzle query: `mock_test_questions` → `mock_tests` (published) → `exam_sections` for the bookmarked question IDs. One paper per question chosen by kind priority `full → pyq_shift → subject → pyq_subject → pyq_chapter`, then test slug ascending. Gives **Q. No.** = `position`, **Subject** = section `name_en`/`name_hi`, **From Test** = mock test `title_en`/`title_hi` plus `slug` as the filter key. A question with no paper link renders `—` for Q. No./Subject/Test and is left out of the filter options.
- Search (current-language question text, note, subject, test title; case-insensitive), Subject filter, Test filter and pagination run client-side over the loaded bookmarks with pure helpers (`src/lib/bookmark-table.ts`). Page size is 5. Filters reset page to 1. Filtered empty state has a "Clear filters" action.
- Checkboxes select rows across pages; header checkbox toggles the rows on the current page. When ≥1 is selected a toolbar shows the count and **Remove selected** (confirm, sequential `DELETE /api/bookmarks/?questionId=…`, then refresh and clear selection).
- **View** opens a `<dialog>` (same `showModal`/focus-return pattern as `CbtSubmitModal`): Q. No./Subject/Test line, passage, question via `<RichText>`, diagram, options in original order (no correct answer/explanation), note textarea (`maxLength=500`) + Save (`POST /api/bookmarks/`), Remove bookmark (`DELETE /api/bookmarks/`), Close. Escape, backdrop click and Close all close it. Existing APIs only.

### Progress & Analytics

`loadDashboard('progress', tab)` gets tab from `resolveProgressTab(searchParams.tab)` (`src/lib/dashboard-progress.ts`; invalid values fall back to `overview`). Tabs: Overview (`/dashboard/progress/`), Subject-wise (`?tab=subject-wise`), Test History (`?tab=test-history`), Time Analysis (`?tab=time-analysis`).

Shared attempt/catalog data is the same as Phase 1: `test_attempts` via RLS, `loadDashboardCatalog()`, target-exam coverage via `getExamPublishedCounts` / `coveragePercent` / `baseTestSlug` / `publicExamSlug`.

**Overview tab**
- Tiles (`grid sm:grid-cols-2 xl:grid-cols-4`):
  - Tests Attempted = number of attempts.
  - Avg Accuracy = mean of all attempt `accuracy` values, 1 decimal (`—` when empty).
  - Best Accuracy = highest attempt `accuracy`, 1 decimal (`—` when empty).
  - Improvement = `accuracyImprovement(chronological accuracies)` with caption "(vs. first 5 tests)". Rule: for n < 2 → `null`; otherwise baseline = mean of the earliest `min(5, n−1)` attempts and recent = mean of the latest `min(5, n−baselineCount)` attempts, so groups never overlap; result = recent − baseline, 1 decimal. Display `formatSignedPercent` (`+3.2%`, `-1.4%`, `0%`, or `—`); emerald when positive, rose when negative, slate when zero.
- **Score Trend (Last 10 Tests)** card: inline SVG line + area chart (`ScoreLineChart`) of the newest up to 10 attempts, oldest→newest, labelled `T1…Tn`, y-axis 0–100% with gridlines and labels at 0/25/50/75/100. Dots marked blue; accessible `role="img"` with an aria-label and a visually hidden ordered list of each point. No `<title>` inside SVG (React 19 hoist issue). Empty state text when no attempts. One point renders centred.
- **Subject-wise Accuracy** card: SVG donut (`SubjectDonut`). Segment arc length = subject accuracy divided by the sum of subject accuracies (palette `#2563eb`, `#8b5cf6`, `#16a34a`, `#60a5fa`, `#f59e0b`, cycling). Centre shows the weighted overall accuracy (`overallAccuracy`: total right / total attempted, 1 decimal) and "Overall". Legend lists colour dot, subject name (current language, fallback other language, fallback `Section X`) and accuracy. Empty state uses `noSubjects`.
- **Preparation Progress** card: target exam name, "X of Y Tests Completed" and "(Z%)" from coverage (distinct attempted papers / published mocks+shifts), green progress bar with `role="progressbar"`. No target exam → `noTarget` + link/button to Settings; target exam but published 0 → `noCoverage`.

**Subject-wise tab**
- Subject accuracy card: per-subject name, right/attempted counts and accuracy % with bar (same aggregated subject rows as Overview).
- Weak chapters card: `user_chapter_stats` rows (now also selecting `correct`), `rankChapters` (attempted ≥ 5 ranked by weakness), responsive table Chapter / Attempted / Correct / Incorrect / Skipped; `minimum` note; `none` empty state.

**Test History tab**
- Reuses `AttemptsTable` with all attempts via `compareAttempts` (newest first, result/retake links, delta). Empty state `empty`.

**Time Analysis tab**
- Dedicated `test_attempts` select: `id, time_taken_sec, responses_json, submitted_at, mock_tests!inner(title_en,title_hi)` newest first; parsed with zod (`responses_json` entries need only `t`). Raw responses are never sent to the browser.
- Tiles: Total time (sum `time_taken_sec`), Avg time per test (total / attempts), Avg time per question (mean `t` across all response entries). Formatting via `formatDuration` (`0s`; `<60` → `Ns`; `<3600` → `Nm` or `Nm Ns`; `≥3600` → `Nh` or `Nh Nm`).
- **Time per test** card: newest up to 10 attempts, each with title, date, duration, question count, avg sec/question, and a horizontal bar scaled to the largest attempt time.
- **Question pace** card: `paceBuckets` — Under 30s (`t < 30`), 30–60s (`30 ≤ t < 60`), 60–90s (`60 ≤ t < 90`), Over 90s (`t ≥ 90`) with counts and share bars.
- Empty attempts → `empty` card.

## Routes and navigation

- `src/config/routes.ts`: add `dashboardProgress: '/dashboard/progress/'`.
- `src/app/dashboard/progress/page.tsx`: reads `searchParams.tab`, renders `Dashboard` with `loadDashboard('progress', tab)`.
- `src/app/dashboard/weak-chapters/page.tsx`: server `redirect(progressTabHref('subject-wise'))`.
- Remove the `weakChapters` view from `loadDashboard` / `DashboardView`; add `progress`.
- Middleware already protects `/dashboard/:path*`; `noindex` comes from `src/app/dashboard/layout.tsx`.

## Layout and theme

- Existing tokens only: `site-card`, `bg-white`, `bg-slate-50`, `border-slate-100/200`, `text-slate-*`, `bg-[var(--site-brand)]`, `text-[var(--site-brand)]`. Add dark-mode support through existing `theme.css` class remaps; SVG chart colours stay fixed mid-tone hex values with slate text via classes.
- 44 px minimum targets for all controls (search, selects, checkboxes wrapped with padding, View, pagination, dialog actions, tabs). No horizontal overflow at 360 px: table becomes stacked cards below `md`, filters wrap, tabs scroll horizontally, pagination wraps.
- Subject/test names use current language with fallback to the other language, like existing dashboard components.

## Copy and tests

- All visible strings added to `dashboardCopy` (`src/lib/i18n.ts`) with EN + HI parity; no hard-coded English in components.
- Unit tests (TDD, RED first):
  - `tests/unit/dashboard-progress.test.ts`: `resolveProgressTab`, `progressTabHref`, `accuracyImprovement` (0/1/2/5/6/9/12 attempts, negative change), `overallAccuracy` (weighted, empty), `paceBuckets` (boundaries 29.9/30/59.9/60/89.9/90), `formatDuration`, `formatSignedPercent`.
  - `tests/unit/bookmark-table.test.ts`: `plainPreview`, `filterBookmarks` (search current language + note + subject/test, filters, combination), `paginateBookmarks` (page count, clamp, range, page size 5).
  - `tests/unit/dashboard.test.ts`: SSR of `BookmarksView` (table row, Q. No./subject/test, controls) and `BookmarkDialog` (Hindi rich text preserved, option order unchanged, note escaped, textarea maxlength); existing `compareAttempts` and `rankChapters` tests stay.
  - `tests/unit/` copy parity test for new dashboard keys.
- E2E: update `tests/e2e/dashboard.spec.ts` paths to include `ROUTES.dashboardProgress` and fixture fields (`time_taken_sec`, `responses_json`, `correct`); assertions for Progress title/tabs and Bookmarks empty state. Add `ROUTES.dashboardProgress` to `tests/audit/site-ui.spec.ts`.

## Verification

`npm run typecheck`, `npm run lint` (0 errors), `npm run test` (expect only the 6 pre-existing DB-less `tests/integration/attempts.test.ts` failures), `NEXT_BUILD_CONCURRENCY=1 npm run build`, local production-style browser preview with fake Supabase + real local catalog reads at 1440×900, 390×844 and 360×800, light + dark, English + Hindi: all progress tabs, bookmarks with seeded fixture rows, dialog open/save/remove, bulk remove. Screenshots to `qa-audit/evidence/dashboard-phase2/`.

## Deviations to log in `docs/build/DEVIATIONS.md`

- Panels 5 and 6 are image-only mockups, not `design/*.html`.
- Rail aligned to the board; Profile entry deferred to Phase 3; Phase 1 section labels and My exams / Explore links removed; weak-chapters now redirects to the Subject-wise tab.
- Real subject names come from the exam data; bookmarks page size 5; checkboxes get a real bulk Remove selected action (the mockup shows no bulk bar); "From Test" shows the full paper title.
- Donut segments are proportional to subject accuracy shares; line chart y-axis is fixed 0–100%; improvement compares non-overlapping newest/earliest windows; `T1…Tn` labels are relative to the displayed last-10 window.
- Preparation Progress uses target-exam paper coverage (distinct attempted papers / published papers), same definition as Phase 1.
- Time Analysis layout is designed here (no mockup panel); question pace buckets and average per-question time derive from `responses_json.t`.
