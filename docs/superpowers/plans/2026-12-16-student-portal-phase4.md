# Student Portal Phase 4 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reskin the RRB NTPC Graduate and Undergraduate PYQ listing pages to match showcase panel 7: heading + subtitle, Exam / Year / Shift / Status filters + search, 6-row table with `Exam / Year`, `Date`, `Shift`, `Questions`, `Action`, `Showing 1–6 of N PYQs` footer and numbered pagination, preserving guest-first public chrome and per-row EN/HI launch.

**Architecture:** Pure pagination helpers in `src/lib/pyq-listing.ts`, a short date formatter in `src/lib/ntpc-graduate.ts`, and a focused client component `src/components/graduate/PyqListingClient.tsx` rendered by `GraduateCatalogClient` only for `mode === 'pyq'`. Copy lives in `NtpcHubLocaleCopy['listing']`. Styles extend `graduate.css` with existing tokens. No new APIs, DB schema, dependencies or routes.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3.4, lucide-react, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-student-portal-phase4-design.md`

## Global Constraints

- Guest-first: PYQ listing stays public, indexable, no login/OTP, no answer keys.
- All visible strings come from `getNtpcHubCopy(track, lang).listing` (EN + HI); no hard-coded visible copy; use `formatCopy` for `{year}`, `{start}`, `{end}`, `{total}`, `{page}`.
- Real data only: 24 Graduate shifts (2026), 57 Undergraduate shifts (2025), 6 per page; no fake subjects/rows/counts.
- Strict TypeScript: no `any`, no `@ts-ignore`, no non-null `!` on external data.
- Keep `PaperActionRow`, hub markup (`article.grad-paper-row`), mock mode listing unchanged.
- Zero horizontal overflow at 360/390/1440 px; 44 px touch targets on mobile; light + dark via existing tokens; visible focus; `aria-current="page"` on active page.
- Never stage `qa-audit/`; never push or deploy.

## Review Focus

- Per-row EN/HI toggle must still produce `.../attempt/?lang=en&start=1` / `?lang=hi&start=1`, and switching to हिन्दी must resolve the result link/score for the Hindi paper (`pyq-progress.spec.ts`).
- Pagination must clamp after filtering/search (e.g. page 2 then search → page 1), and every filter/search change resets to page 1.
- Exam select navigation must land on the other track's `/pyq/` route with fresh state and correct track row labels/year.
- Existing hub, detail and mock listing selectors must not regress.

---

### Task 1: Pure helpers and short date label

**Files:**
- Create: `src/lib/pyq-listing.ts`
- Modify: `src/lib/ntpc-graduate.ts` (add `formatIsoDateLabelShort`)
- Test: `tests/unit/pyq-listing.test.ts`

**Interfaces:**
- `PYQ_PAGE_SIZE = 6`
- `paginatePyqs<T>(items: readonly T[], requestedPage: number, pageSize = PYQ_PAGE_SIZE): { page; totalPages; items: T[]; rangeStart; rangeEnd }`
- `paginationModel(currentPage: number, totalPages: number, maxVisible = 5): Array<number | 'ellipsis'>`
- `formatIsoDateLabelShort(dateIso: string, lang: Lang): string` — `'2026-03-16'`, `'en'` → `'16 Mar 2026'`; `'hi'` → `'16 मार्च 2026'`; invalid input → unchanged.

**Rules pinned:** 24 items page 1 → 6 items, `rangeStart: 1`, `rangeEnd: 6`, `totalPages: 4`; page 4 → items 19–24; page 99 clamps to 4; page 0/NaN clamps to 1; empty → `page 1`, `totalPages 1`, `rangeStart 0`, `rangeEnd 0`, `items []`. `paginationModel`: `(1, 0) → []`; `(1, 4) → [1,2,3,4]`; `(1, 10) → [1,2,3,4,5,'ellipsis',10]`; `(5, 10) → [1,'ellipsis',4,5,6,'ellipsis',10]`; `(10, 10) → [1,'ellipsis',6,7,8,9,10]`; `(1, 6) → [1,2,3,4,5,6]`.

- [x] **Step 1:** Write failing `tests/unit/pyq-listing.test.ts` helper tests (+ short date tests).
- [x] **Step 2:** Run `npx vitest run tests/unit/pyq-listing.test.ts` (expect module-not-found / missing export).
- [x] **Step 3:** Implement `src/lib/pyq-listing.ts` and `formatIsoDateLabelShort`.
- [x] **Step 4:** Re-run tests; commit explicit paths.

### Task 2: EN + HI listing copy

**Files:**
- Modify: `src/lib/ntpc-graduate.ts` (`graduateHubCopy`, `undergraduateHubCopy`, `NtpcHubLocaleCopy['listing']`)
- Test: `tests/unit/ntpc-graduate.test.ts`

**New keys:** `pyqListHeading`, `pyqListSub`, `pyqRowLabel`, `filterExam`, `filterYear`, `filterStatus`, `colExamYear`, `colDate`, `colQuestions`, `colAction`, `showingRange`, `goToPage`, `paginationLabel`, `prevPage`, `nextPage`, `noMatchingPyq`.
**Removed keys:** `allDates`, `showingPrefix`, `shiftsSuffix`.

- [x] **Step 1:** Add failing copy assertions to `tests/unit/ntpc-graduate.test.ts` (all new keys non-empty in both tracks/languages, placeholders `{year}`, `{start}`, `{end}`, `{total}`, `{page}` present, EN/HI heading differ).
- [x] **Step 2:** Run test (RED).
- [x] **Step 3:** Add EN/HI copy and type updates; update GraduateCatalogClient references only as needed in Task 3.
- [x] **Step 4:** Run `npx vitest run tests/unit/ntpc-graduate.test.ts`; commit explicit paths.

### Task 3: PyqListingClient component, SSR test and CSS

**Files:**
- Create: `src/components/graduate/PyqListingClient.tsx`
- Modify: `src/components/graduate/GraduateCatalogClient.tsx` (`mode === 'pyq'` branch renders `PyqListingClient`; mock branch unchanged)
- Modify: `src/components/graduate/graduate.css` (`.grad-filter-box`, `.grad-filter-grid`, `.grad-reset-btn`, `.grad-pyq-card`, `.grad-pyq-table`, `.grad-pyq-row`, `.grad-pyq-*`, `.grad-pyq-footer`, `.grad-pagination`, `.grad-page-btn`)
- Modify: `src/server/ntpc-pages.tsx` (key the list view by track + mode)
- Test: `tests/unit/pyq-listing.test.ts` (SSR via `renderToStaticMarkup`, mock `next/navigation`)

**Behavior:**
- Heading card with `h1` `l.pyqListHeading` and `p` `l.pyqListSub`.
- Filter card: `.grad-filter-grid` with Exam/Year/Shift/Status labelled select boxes; search row with search input (`aria-label`/placeholder `l.searchPlaceholder`) and `grad-reset-btn` Reset Filters (min-height 44 px).
- Table card: `table.grad-pyq-table` with `<caption className="sr-only">`, 5 columns; 6 rows `tr.grad-pyq-row[data-paper-slug]`; each cell has `data-label` for stacked `<900px` layout.
- Row action cell: completed result pill link (`resultPath(activeTest.slug)`, score `${formatMarkNumber(score)}/${item.totalMarks}` or `attemptedBadge`), active `In Progress` pill, EN/HI segmented toggle, launch link (`resolveDirectLaunchHref(item, selectedLang) ?? detailHref`) with `Attempt`/`Resume` label and aria-label including title + language.
- Footer: `Showing …` via `formatCopy(l.showingRange, { start, end, total })`; pagination nav with numbered buttons, ellipsis, prev (when page > 1) and next (disabled at last), all with aria-labels.
- Empty state: `l.noMatchingPyq` + Reset Filters button.
- Exam select change: `router.push(ntpcTrackPyqListPath(value === 'undergraduate' ? 'undergraduate' : 'graduate'))`.
- Status map effect mirrors previous listing; filter via `filterGraduateShifts` + status filter.

- [x] **Step 1:** Add failing SSR tests (heading, filters, 6 rows, footer range, row label, detail href, launch href, pagination aria labels, empty state, Undergraduate row label/year).
- [x] **Step 2:** Run `npx vitest run tests/unit/pyq-listing.test.ts` (RED).
- [x] **Step 3:** Implement component, wire into `GraduateCatalogClient`, add CSS + key.
- [x] **Step 4:** Run typecheck + unit tests; commit explicit paths.

### Task 4: Update E2E/unit selectors and docs

**Files:**
- Modify: `tests/e2e/rrb-ntpc-graduate.spec.ts`, `tests/e2e/pyq-progress.spec.ts`, `tests/e2e/qa-fixes.spec.ts`
- Modify: `docs/build/DEVIATIONS.md`, `docs/build/PROGRESS.md`

**Assertion updates:** new heading `Previous Year Questions (PYQs)`; rows `tr.grad-pyq-row`; `select[aria-label="Shift"]`, `select[aria-label="Status"]`, `select[aria-label="Year"]`, `select[aria-label="Exam"]`; footer `Showing 1–6 of 24 PYQs` / `Showing 1–6 of 57 PYQs` / `Showing 1–3 of 3 PYQs`; short dates `16 Mar 2026`; pagination page 2 (`Showing 7–12 of 24 PYQs`); legacy redirect/empty mobile checks; mock listing/hub assertions unchanged.

- [x] **Step 1:** Update E2E assertions and `npx playwright test --list`.
- [x] **Step 2:** Run gates: `npm run typecheck`, `npm run lint`, `npx vitest run tests/unit --maxWorkers=2`, `NEXT_BUILD_CONCURRENCY=1 NODE_OPTIONS=--max-old-space-size=1536 npm run build`.
- [x] **Step 3:** Local dev preview (fake Supabase + Playwright script in `qa-audit/tools/dashboard-phase4-preview.mjs`, screenshots `qa-audit/evidence/dashboard-phase4/`) covering 1440×900, 390×844 light/dark, Hindi 360×800, filters/pagination/exam switch/language launch/overflow/zero errors; fix any failures.
- [x] **Step 4:** Append `PROGRESS.md` and `DEVIATIONS.md` entries, tick plan boxes, commit explicit tracked paths.
