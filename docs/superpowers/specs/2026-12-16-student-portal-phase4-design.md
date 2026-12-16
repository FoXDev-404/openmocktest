# Student portal — Phase 4: PYQ listing reskin

Date: 2026-12-16
Source of truth: `OpenMockTest.com UI Showcase Board.png` panel 7 (Previous Year Questions), plus the shared rail.
Builds on: `docs/superpowers/specs/2026-12-16-student-portal-phase1-design.md` through Phase 3.
Owner approved moving to Phase 4 on 2026-12-16 ("do as you wish").

## Intent

Phases 1–3 delivered the signed-in portal shell, Dashboard, My Tests, Progress & Analytics,
Bookmarks, Profile & Settings. Phase 4 reskins the public PYQ listing pages
(`/rrb-ntpc-graduate/pyq/` and `/rrb-ntpc-undergraduate/pyq/`) to match showcase panel 7:
a **Previous Year Questions (PYQs)** heading with subtitle, an Exam / Year / Shift filter row,
a five-column table (Exam / Year, Date, Shift, Questions, Action), a `Showing 1–6 of N PYQs`
footer and numbered pagination.

The listing keeps the public `GraduatePageChrome` (guest-first, SEO/indexable) rather than the
dashboard sidebar, and keeps per-row English / हिन्दी launch because each NTPC shift has separate
English and Hindi papers.

## Scope

1. **Heading card:** visible `<h1>` is `Previous Year Questions (PYQs)` with the subtitle
   `Practise real RRB NTPC questions from past years and get exam-ready.` (EN + HI). The
   existing track-specific `pyqPageTitle` / `pyqPageDesc` remain metadata-only.
2. **Filter row** inside a card, each control rendered as a bordered label + select box:
   - **Exam** (`aria-label="Exam"`): options `RRB NTPC Graduate` / `RRB NTPC Undergraduate`;
     selecting the other track calls `router.push(ntpcTrackPyqListPath(otherTrack))`. Values come
     from the two real tracks' `heroTitle` copy.
   - **Year** (`aria-label="Year"`): `All Years` plus the real `years` prop.
   - **Shift** (`aria-label="Shift"`): `All Shifts` plus the distinct shift numbers present in
     `shifts` (1–3). Replaces the mockup's `Subject` filter because `GraduateShiftItem` has no
     paper-level subject (every shift paper contains GA, Maths and Reasoning).
   - **Status** (`aria-label="Status"`): `All Status`, `Not Attempted`, `In Progress`,
     `Completed` — preserved from the previous listing so real local progress filtering keeps
     working.
   - Search input (`Search by date, month (e.g. 16 March), or shift...`) retained and a
     `Reset Filters` button. Stage tabs are removed from the PYQ listing; all published PYQ
     shifts are CBT 1 and the empty CBT 2 honest state stays on the hub.
   - Every filter/search change resets to page 1.
3. **Table** (`table.grad-pyq-table`) with `thead` columns `Exam / Year`, `Date`, `Shift`,
   `Questions`, `Action`:
   - 6 rows per page (`PYQ_PAGE_SIZE = 6`).
   - `tr.grad-pyq-row[data-paper-slug]`:
     - Exam / Year: detail-page `Link` with `{track} – PYQ ({year})`
       (`RRB NTPC Graduate – PYQ (2026)`; Undergraduate equivalent; localized in Hindi).
     - Date: `<time dateTime={item.dateIso}>` with the short label `16 Mar 2026` /
       `16 मार्च 2026` via `formatIsoDateLabelShort` (full-month `formatIsoDateLabel` stays for
       hub/detail).
     - Shift: `Shift 1` / `शिफ्ट 1`.
     - Questions: `item.totalQuestions`.
     - Action: existing EN / हिन्दी segmented toggle + direct-launch `Attempt` / `Resume` link
       (`resolveDirectLaunchHref` → `/attempt/?lang=...&start=1`), plus the existing completed
       score/result pill link (`resultPath(activeTest.slug)`) or `In Progress` pill.
   - Empty state (no rows match): `No PYQ papers match these filters.` + `Reset Filters`.
4. **Footer and pagination** inside the table card:
   - `Showing {start}–{end} of {total} PYQs` using `formatCopy` (e.g. `Showing 1–6 of 24 PYQs`).
   - `nav[aria-label="PYQ pages"]` with numbered buttons (active page `aria-current="page"`,
     `aria-label="Go to page N"`), `'ellipsis'` gaps, a previous chevron that appears after
     page 1, and a next chevron disabled on the last page.
   - Pure `paginationModel(currentPage, totalPages, maxVisible = 5)`:
     - `totalPages <= 6`: all numbers.
     - near start (`current <= maxVisible - 2`): first `maxVisible` numbers, ellipsis, last.
     - near end (`current >= totalPages - 2`): first, ellipsis, last `maxVisible` numbers.
     - middle: first, ellipsis, `current-1,current,current+1`, ellipsis, last.
5. **Implementation structure:**
   - `src/lib/pyq-listing.ts` (pure): `PYQ_PAGE_SIZE`, `paginatePyqs`, `paginationModel`.
   - `formatIsoDateLabelShort(dateIso, lang)` added in `src/lib/ntpc-graduate.ts` beside
     `formatIsoDateLabel`.
   - `src/components/graduate/PyqListingClient.tsx`: client component rendered by
     `GraduateCatalogClient` when `mode === 'pyq'`; owns filters, paging, status map, rows.
   - `GraduateCatalogClient` mock branch (`mode === 'mock'`) and `PaperActionRow` stay unchanged
     so the hub and mock listing keep their `article.grad-paper-row` markup.
   - `src/components/graduate/graduate.css`: add `.grad-pyq-*`, `.grad-filter-*`, `.grad-reset-btn`,
     `.grad-page-*` styles using existing `--study-*` / `--grad-*` tokens; stacked-card table
     layout under `900px` so 360–1440 px has zero horizontal overflow.
   - `src/server/ntpc-pages.tsx`: pass `key={`${track}-${mode}`}` (or track) so switching tracks
     resets client state.
6. **Copy:** `src/lib/ntpc-graduate.ts` `NtpcHubLocaleCopy['listing']`:
   - Add EN + HI: `pyqListHeading`, `pyqListSub`, `pyqRowLabel`, `filterExam`, `filterYear`,
     `filterStatus`, `colExamYear`, `colDate`, `colQuestions`, `colAction`, `showingRange`,
     `goToPage`, `paginationLabel`, `prevPage`, `nextPage`, `noMatchingPyq`.
   - Remove now-unused `allDates`, `showingPrefix`, `shiftsSuffix`.
   - Undergraduate overrides `pyqRowLabel` for its track.
   - `shiftPrefix` doubles as the Shift filter label and column header.

## Non-goals

- No changes to detail pages, attempt routes, hub, mock listing, dashboard, APIs, DB schema,
  dependencies or middleware.
- No fake Subject filter and no fake rows/dates/counts (panel 7's 2024/2023/2022/28 rows are
  illustrative; real data is 24 Graduate 2026 shifts and 57 Undergraduate 2025 shifts).

## Verification

- TDD unit tests: `tests/unit/pyq-listing.test.ts` (helpers + SSR of `PyqListingClient` via
  `renderToStaticMarkup` with mocked `next/navigation`), plus copy/date tests in
  `tests/unit/ntpc-graduate.test.ts`.
- Updated E2E assertions: `tests/e2e/rrb-ntpc-graduate.spec.ts`,
  `tests/e2e/pyq-progress.spec.ts`, `tests/e2e/qa-fixes.spec.ts` for the new heading, row
  selector `tr.grad-pyq-row`, filter aria-labels and `Showing … PYQs` footer.
- Gates: `npm run typecheck` 0; `npm run lint` 0 errors; `npx vitest run tests/unit --maxWorkers=2`
  all pass; `npx playwright test --list` exits 0;
  `NEXT_BUILD_CONCURRENCY=1 NODE_OPTIONS=--max-old-space-size=1536 npm run build` exits 0.
- Local dev preview (Playwright, read-only catalog) at 1440×900 and 390×844 (light + dark),
  Hindi at 360×800: heading/subtitle, filters (Exam track switch, Year, Shift, Status, search,
  Reset), pagination (page 2, next/prev, range), per-row EN/HI launch hrefs, progress/result
  pill, empty state, zero horizontal overflow, zero page errors. Screenshots in
  `qa-audit/evidence/dashboard-phase4/`.

## Deviations to log in `docs/build/DEVIATIONS.md`

- Panel 7 is an image-only mockup (no `design/` HTML); parity/visual harnesses do not cover it.
- The public listing keeps `GraduatePageChrome` (site header/footer + breadcrumb) instead of
  the dashboard sidebar/rail shown in the showcase board; the route stays guest-first and
  indexable.
- `Subject` filter is replaced by `Shift` (no paper-level subject); `Status` and the search
  input are kept beyond the mockup's three filters; Reset Filters is kept.
- Each row keeps the EN / हिन्दी toggle beside `Attempt`/`Resume` (mockup shows a single
  Attempt button) because every NTPC shift has separate English and Hindi papers.
- Completed/in-progress rows show the existing result-score / In Progress pill and result link
  in the Action cell; rows show `Questions` only (no minutes/marks meta in the table).
- Mock listing (`/…/mock-test/`) still uses the previous toolbar/card markup (out of scope).
