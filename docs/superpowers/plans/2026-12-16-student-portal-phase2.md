# Student Portal Phase 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Bookmarks table (panel 5) and Progress & Analytics page (panel 6) for the signed-in student portal, and align the rail with the owner's showcase board.

**Architecture:** Pure metric/filter helpers in `src/lib/` feed server-rendered client components under `src/components/dashboard/`. `loadDashboard('progress', tab)` loads only the active tab's data; `/dashboard/weak-chapters/` becomes a server redirect. Bookmarks are loaded server-side through RLS plus one Drizzle query for question content and paper metadata; filtering, pagination and selection run client-side. No new dependencies, no API routes, no migrations.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3.4, zod, lucide-react, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-student-portal-phase2-design.md`

## Global Constraints

- All visible copy goes through `dashboardCopy` in `src/lib/i18n.ts`, EN + HI, no hard-coded strings. Interpolated copy uses `{name}` placeholders replaced by a tiny local helper; never raw concatenation of word-order-sensitive sentences.
- Strict TypeScript: no `any`, no `@ts-ignore`, no non-null `!` on external data.
- No new dependencies, no new API routes, no DB migrations, no DB writes. Bookmark save/remove and profile save use the existing API routes.
- Dashboard routes stay `noindex` (`src/app/dashboard/layout.tsx`) and middleware-protected (`/dashboard/:path*`).
- Real data only: no sample percentages, counts, subjects or test names. Empty states always render real copy.
- 44 px minimum touch targets; visible focus; `aria-current="page"` on active rail/tab item; `role="progressbar"` with aria values for bars.
- Dark mode only through existing tokens/classes remapped in `src/app/theme.css` (`bg-white`, `bg-slate-*`, `bg-blue-50`, `bg-emerald-50`, `bg-amber-50`, `bg-rose-50`, `text-slate-*`, `text-blue-700`, `text-emerald-700`, `text-rose-700`, `border-slate-*`). SVG gridlines use `stroke="var(--study-line)"`; SVG text uses `fill="currentColor"` inside `text-slate-600` groups.
- Every query stays sequential (no `Promise.all` with postgres.js `max: 1`).
- Never stage `qa-audit/` (untracked scratch/evidence). Never push or deploy.

## Review Focus

- A bookmarked question linked to both a main paper and a chapter drill must pick the main paper for Q. No./Subject/From Test. → `pickBookmarkPapers` tests in Task 2.
- A bookmark whose question is unpublished/deleted or has no paper link must render `—` placeholders and still open the dialog with note + remove. → `BookmarksView` SSR test in Task 5.
- An account with zero attempts must show `0`, `—` and empty states on Progress Overview, never `NaN`. → helper tests in Task 1 + `ProgressOverview` SSR test in Task 4.
- An attempt with `responses_json: {}` must yield `—` for average per question and `noPaceData` for pace, never `NaN`. → `ProgressTimeAnalysis` SSR test in Task 4.
- Bookmark filters reducing rows below the current page must clamp to a valid page; 0 rows must show the empty state. → `paginateBookmarks` tests in Task 2.

---

### Task 1: Progress helpers, shared types, route constant

**Files:**
- Create: `src/lib/dashboard-progress.ts`
- Modify: `src/config/routes.ts` (add `dashboardProgress: '/dashboard/progress/'` to `ROUTES`)
- Test: `tests/unit/dashboard-progress.test.ts`

**Interfaces:**
- Produces:
  - `PROGRESS_TABS = ['overview', 'subject-wise', 'test-history', 'time-analysis'] as const`, `ProgressTab`
  - `resolveProgressTab(value: string | string[] | undefined | null): ProgressTab`
  - `progressTabHref(tab: ProgressTab): string` — overview → `ROUTES.dashboardProgress`, others → `${ROUTES.dashboardProgress}?tab=${tab}`
  - `accuracyImprovement(chronologicalAccuracies: readonly number[]): number | null`
  - `overallAccuracy(rows: readonly { right: number; attempted: number }[]): number | null`
  - `formatSignedPercent(value: number | null): string`
  - `PACE_BUCKET_KEYS`, `PaceBucketKey`, `PaceBucket = { key: PaceBucketKey; count: number }`, `paceBuckets(seconds: readonly number[]): PaceBucket[]`
  - `formatDuration(totalSeconds: number): string`
  - Shared types: `ProgressSubject = { code: string; nameEn: string | null; nameHi: string | null; right: number; attempted: number; accuracy: number }`, `ProgressTrendPoint = { id: string; accuracy: number; titleEn: string; titleHi: string; submittedAt: string }`, `ProgressMetrics = { count: number; avgAccuracy: number | null; bestAccuracy: number | null; improvement: number | null }`, `ProgressCoverage = { attempted: number; published: number; percent: number }`, `ProgressTargetExam = { slug: string; name: string }`, `TimeSummary = { totalTimeSec: number; avgPerTestSec: number | null; avgPerQuestionSec: number | null; totalQuestions: number }`, `TimeAttempt = { id: string; titleEn: string; titleHi: string; submittedAt: string; timeTakenSec: number; questionCount: number; avgSecPerQuestion: number | null }`.

**Rules pinned:** improvement baseline count = `min(5, n - 1)`, recent count = `min(5, n - baselineCount)` (non-overlapping); n < 2 → `null`; result rounded to 1 decimal. `paceBuckets` boundaries: `<30`, `30 ≤ t < 60`, `60 ≤ t < 90`, `t ≥ 90`, keys `under30`, `thirtyToSixty`, `sixtyToNinety`, `overNinety`. `formatDuration`: `<60s` → `Ns`; `<3600s` → `Nm` or `Nm Ns`; else `Nh` or `Nh Nm`; `0`, negative and non-finite → `0s`. `formatSignedPercent`: `null` → `—`, rounded zero → `0%`, positive `+3.2%`, negative `-1.4%`, strip trailing `.0`.

- [ ] **Step 1: Write failing tests** in `tests/unit/dashboard-progress.test.ts`:
  - `resolveProgressTab`: undefined, null, `''`, `'bogus'`, `['bogus']` → `'overview'`; `'subject-wise'` → `'subject-wise'`; `['test-history', 'overview']` → `'test-history'`.
  - `progressTabHref`: overview → `'/dashboard/progress/'`; `'subject-wise'` → `'/dashboard/progress/?tab=subject-wise'`; `'time-analysis'` → `'/dashboard/progress/?tab=time-analysis'`.
  - `accuracyImprovement`: `[]` and `[70]` → `null`; `[60, 70]` → `10`; `[60,60,60,60,60,70]` → `10`; `[50,50,50,50,50,70,70]` → `20`; `[40,40,40,40,40,100,100,60,60,60,60,60]` → `20`; `[80,60]` → `-20`; `[66.6,70]` → `3.4`.
  - `overallAccuracy`: `[{right:3,attempted:4},{right:1,attempted:4}]` → `50`; `[{right:2,attempted:3}]` → `66.7`; `[]` and zero attempted → `null`.
  - `formatSignedPercent`: `null` → `'—'`, `0` → `'0%'`, `-0.04` → `'0%'`, `13` → `'+13%'`, `3.24` → `'+3.2%'`, `-1.44` → `'-1.4%'`.
  - `paceBuckets([29.9,30,59.9,60,89.9,90])` → counts `[1,2,2,1]` in key order; `[]` → all zero.
  - `formatDuration`: `0` → `'0s'`, `-5` → `'0s'`, `45` → `'45s'`, `60` → `'1m'`, `90` → `'1m 30s'`, `3599` → `'59m 59s'`, `3600` → `'1h'`, `3720` → `'1h 2m'`, `7265` → `'2h 1m'`.
- [ ] **Step 2: Run `npx vitest run tests/unit/dashboard-progress.test.ts`** — expect module-not-found failure.
- [ ] **Step 3: Implement helpers** in `src/lib/dashboard-progress.ts` and add `dashboardProgress` to `ROUTES`. Add the shared types listed above.
- [ ] **Step 4: Re-run test and `npm run typecheck`** — both pass.
- [ ] **Step 5: Commit** `git add src/lib/dashboard-progress.ts src/config/routes.ts tests/unit/dashboard-progress.test.ts && git commit -m "add progress analytics helpers and route constant"`.

### Task 2: Bookmark table helpers and shared types

**Files:**
- Create: `src/lib/bookmark-table.ts`
- Test: `tests/unit/bookmark-table.test.ts`

**Interfaces:**
- Produces:
  - `BookmarkQuestion`, `BookmarkPaper`, `ClientBookmark = { question_id: string; note: string | null; question: BookmarkQuestion | null; paper: BookmarkPaper | null }` where `BookmarkQuestion = { id, textEn, textHi, passageEn, passageHi, optionsEn, optionsHi, imageUrl }` (nullable strings/arrays as in DB) and `BookmarkPaper = { qNo: number; subjectCode: string; subjectNameEn: string; subjectNameHi: string; testSlug: string; testTitleEn: string; testTitleHi: string }`
  - `BookmarkRowLike = { question_id: string; note: string | null; question: { textEn: string | null; textHi: string | null } | null; paper: BookmarkPaper | null }`
  - `plainPreview(html: string | null | undefined): string`
  - `bookmarkQuestionHtml(row: BookmarkRowLike, lang: Lang): string | null` — HI only when `textHi` non-empty, else `textEn ?? textHi`
  - `bookmarkSubjectKey(row): string | null` — `${subjectCode}:${subjectNameEn}` or null
  - `bookmarkSubjectLabel(row, lang): string | null` — current language with fallback to other language, null without paper
  - `bookmarkTestTitle(row, lang): string | null`
  - `BookmarkFilters = { query: string; subject: string; test: string }`, `filterBookmarks<T extends BookmarkRowLike>(rows, filters, lang): T[]` — search matches question text preview, note, subject label, test title, case-insensitive; `'all'` disables subject/test filter
  - `BookmarkFilterOption = { key: string; label: string }`, `bookmarkFilterOptions<T extends BookmarkRowLike>(rows, lang): { subjects: BookmarkFilterOption[]; tests: BookmarkFilterOption[] }` — unique, sorted by label, skips rows without paper
  - `BookmarkPage<T> = { page: number; pageCount: number; items: T[]; from: number; to: number; total: number }`, `paginateBookmarks<T>(rows, page, pageSize = 5): BookmarkPage<T>` — page clamped to `1..max(1, ceil(total/pageSize))`, empty → `from: 0, to: 0, page: 1, pageCount: 1`
  - `BookmarkPaperLinkLike = { questionId: string; kind: MockTestKind; testSlug: string; position: number; sectionCode: string; sectionNameEn: string; sectionNameHi: string; testTitleEn: string; testTitleHi: string }`
  - `pickBookmarkPapers<T extends BookmarkPaperLinkLike>(links: readonly T[]): Map<string, T>` — per `questionId`, priority `full (0) → pyq_shift (1) → subject (2) → pyq_subject (3) → pyq_chapter (4)`, ties by `testSlug` ascending.

**Rules pinned:** `plainPreview` replaces `<br>`, `</p>`, `</li>`, `</div>` with a space, removes remaining tags, decodes named entities (`amp`, `lt`, `gt`, `quot`, `apos`, `nbsp`, `ndash`, `mdash`) and numeric entities, collapses whitespace, trims. Strip tags before decoding so `&lt;b&gt;` stays visible text.

- [ ] **Step 1: Write failing tests** in `tests/unit/bookmark-table.test.ts`:
  - `plainPreview('<p>What is <b>2 + 2</b>?</p>')` → `'What is 2 + 2?'`; `'Line<br>break'` → `'Line break'`; `'A &amp; B&nbsp;&lt; C'` → `'A & B < C'`; `'&#8377;5 &quot;only&quot;'` → `'₹5 "only"'`; `null`/`''` → `''`.
  - `filterBookmarks` fixture: rows EN + HI, one note `'Revise algebra'`, papers with two subjects/tests; asserts search matches question text in current language (`lang='hi'` uses Hindi, `'en'` uses English), note search, subject/test name search, case-insensitivity, subject filter key, test filter slug, combined filters, `'all'` returns all, whitespace query returns all.
  - `bookmarkFilterOptions` returns unique sorted subjects/tests in current language and ignores rows with `paper: null`.
  - `paginateBookmarks`: 12 rows page 1 → items 0–4, `from: 1, to: 5, pageCount: 3`; page 3 → 2 items, `from: 11, to: 12`; page 99 clamps to 3; page 0 clamps to 1; `[]` → `items: [], from: 0, to: 0, page: 1, pageCount: 1`.
  - `pickBookmarkPapers`: mixed `pyq_chapter`/`pyq_shift`/`full` for one question picks `full`; same-kind tie picks lower `testSlug`; two questions map independently; empty array → empty map.
- [ ] **Step 2: Run `npx vitest run tests/unit/bookmark-table.test.ts`** — expect module-not-found failure.
- [ ] **Step 3: Implement helpers and types** in `src/lib/bookmark-table.ts`.
- [ ] **Step 4: Re-run test and `npm run typecheck`** — both pass.
- [ ] **Step 5: Commit** `git add src/lib/bookmark-table.ts tests/unit/bookmark-table.test.ts && git commit -m "add bookmark table helpers and paper selection"`.

### Task 3: English + Hindi copy and copy parity test

**Files:**
- Modify: `src/lib/i18n.ts` (`dashboardCopy.en` and `dashboardCopy.hi`)
- Test: Create `tests/unit/dashboard-copy.test.ts`

**Copy keys (EN / HI):**
- Update EN values to mockup title case: `myTests: 'My Tests'`, `testsAttempted: 'Tests Attempted'`, `bestAccuracy: 'Best Accuracy'`, `subjectAccuracy: 'Subject-wise Accuracy'`.
- Add keys (EN / HI):
  - `reports` `'Reports'` / `'रिपोर्ट्स'`
  - `progressTitle` `'Progress & Analytics'` / `'प्रगति और विश्लेषण'`
  - `progressIntro` `'Track your progress, analyze performance and identify areas to improve.'` / `'अपनी प्रगति देखें, प्रदर्शन का विश्लेषण करें और सुधार के क्षेत्र पहचानें।'`
  - `progressTabs` `'Progress sections'` / `'प्रगति अनुभाग'`
  - `overview` `'Overview'` / `'अवलोकन'`
  - `subjectWise` `'Subject-wise'` / `'विषय-वार'`
  - `testHistory` `'Test History'` / `'टेस्ट इतिहास'`
  - `timeAnalysis` `'Time Analysis'` / `'समय विश्लेषण'`
  - `avgAccuracy` `'Avg Accuracy'` / `'औसत सटीकता'`
  - `improvement` `'Improvement'` / `'सुधार'`
  - `vsFirstFive` `'(vs. first 5 tests)'` / `'(पहले 5 टेस्ट की तुलना में)'`
  - `scoreTrendTitle` `'Score Trend (Last 10 Tests)'` / `'स्कोर रुझान (पिछले 10 टेस्ट)'`
  - `overall` `'Overall'` / `'कुल'`
  - `preparationProgress` `'Preparation Progress'` / `'तैयारी की प्रगति'`
  - `ofTestsCompleted` `'{attempted} of {published} Tests Completed'` / `'{published} में से {attempted} टेस्ट पूरे'`
  - `chapter` `'Chapter'` / `'अध्याय'`
  - `correct` `'Correct'` / `'सही'`
  - `correctOfAttempted` `'{right} / {attempted} correct'` / `'{attempted} में से {right} सही'`
  - `subject` `'Subject'` / `'विषय'`
  - `totalTime` `'Total time'` / `'कुल समय'`
  - `avgPerTest` `'Avg time per test'` / `'प्रति टेस्ट औसत समय'`
  - `avgPerQuestion` `'Avg time per question'` / `'प्रति प्रश्न औसत समय'`
  - `timePerTest` `'Time per test'` / `'प्रति टेस्ट समय'`
  - `questionPace` `'Question pace'` / `'प्रश्नों की गति'`
  - `questions` `'Questions'` / `'प्रश्न'`
  - `questionsCount` `'{n} questions'` / `'{n} प्रश्न'`
  - `avgSecondsPerQuestion` `'{duration} avg per question'` / `'प्रति प्रश्न औसत {duration}'`
  - `under30` `'Under 30s'` / `'30 से. से कम'`
  - `thirtyToSixty` `'30–60s'` / `'30–60 से.'`
  - `sixtyToNinety` `'60–90s'` / `'60–90 से.'`
  - `overNinety` `'Over 90s'` / `'90 से. से अधिक'`
  - `noPaceData` `'No per-question timing recorded yet.'` / `'अभी प्रति-प्रश्न समय दर्ज नहीं है।'`
  - `bookmarksIntro` `'Your saved questions for quick revision.'` / `'त्वरित दोहराव के लिए आपके सहेजे गए प्रश्न।'`
  - `searchBookmarks` `'Search in bookmarks...'` / `'बुकमार्क में खोजें...'`
  - `subjectFilter` `'Subject:'` / `'विषय:'`
  - `allSubjects` `'All Subjects'` / `'सभी विषय'`
  - `testFilter` `'Test:'` / `'टेस्ट:'`
  - `allTests` `'All Tests'` / `'सभी टेस्ट'`
  - `qNo` `'Q. No.'` / `'प्र. सं.'`
  - `questionPreview` `'Question (Preview)'` / `'प्रश्न (झलक)'`
  - `fromTest` `'From Test'` / `'टेस्ट से'`
  - `action` `'Action'` / `'कार्रवाई'`
  - `view` `'View'` / `'देखें'`
  - `showingBookmarks` `'Showing {from}–{to} of {total} bookmarked questions'` / `'{total} में से {from}–{to} बुकमार्क किए गए प्रश्न दिखाए जा रहे हैं'`
  - `pagination` `'Bookmark pages'` / `'बुकमार्क पृष्ठ'`
  - `previousPage` `'Previous page'` / `'पिछला पृष्ठ'`
  - `nextPage` `'Next page'` / `'अगला पृष्ठ'`
  - `pageNumber` `'Page {n}'` / `'पृष्ठ {n}'`
  - `selectAllPage` `'Select all bookmarks on this page'` / `'इस पृष्ठ के सभी बुकमार्क चुनें'`
  - `selectBookmark` `'Select bookmark: {title}'` / `'बुकमार्क चुनें: {title}'`
  - `selectedCount` `'{n} selected'` / `'{n} चयनित'`
  - `removeSelected` `'Remove selected'` / `'चयनित हटाएँ'`
  - `removeSelectedConfirm` `'Remove {n} selected bookmarks?'` / `'{n} चयनित बुकमार्क हटाएँ?'`
  - `removeBookmark` `'Remove bookmark'` / `'बुकमार्क हटाएँ'`
  - `close` `'Close'` / `'बंद करें'`
  - `noMatchingBookmarks` `'No bookmarks match these filters.'` / `'इन फ़िल्टरों से कोई बुकमार्क मेल नहीं खाता।'`
  - `clearFilters` `'Clear filters'` / `'फ़िल्टर साफ़ करें'`
  - `bookmarkPreview` `'Bookmarked question'` / `'बुकमार्क किया गया प्रश्न'`

- [ ] **Step 1: Write failing test** `tests/unit/dashboard-copy.test.ts`: assert `Object.keys(dashboardCopy.hi).sort()` equals `Object.keys(dashboardCopy.en).sort()`; for a `newKeys` list (all keys added above) assert both languages are non-empty strings and differ from each other.
- [ ] **Step 2: Run `npx vitest run tests/unit/dashboard-copy.test.ts`** — expect failure (keys missing).
- [ ] **Step 3: Add the copy** to both language objects.
- [ ] **Step 4: Re-run test and `npm run typecheck`** — pass.
- [ ] **Step 5: Commit** `git add src/lib/i18n.ts tests/unit/dashboard-copy.test.ts && git commit -m "add phase 2 dashboard copy in english and hindi"`.

### Task 4: Progress UI components + SSR tests

**Files:**
- Create: `src/components/dashboard/ScoreLineChart.tsx`
- Create: `src/components/dashboard/SubjectDonut.tsx`
- Create: `src/components/dashboard/ProgressOverview.tsx`
- Create: `src/components/dashboard/ProgressSubjects.tsx`
- Create: `src/components/dashboard/ProgressTimeAnalysis.tsx`
- Create: `src/components/dashboard/Progress.tsx`
- Test: `tests/unit/dashboard.test.ts` (add SSR cases; keep existing cases until Task 6)

**Interfaces:**
- `ScoreLineChart({ points, lang }: { points: readonly ProgressTrendPoint[]; lang: Lang })` — empty → `c.empty`; otherwise SVG `viewBox="0 0 360 180"`, y-axis 0–100 with gridlines/labels at 0/25/50/75/100, x labels `T1..Tn` oldest→newest, line + area + dots, no `<title>`, `role="img"` with `aria-label={c.scoreTrendTitle}`, followed by `<ol className="sr-only">` listing every point (`label`, accuracy, localized title).
- `SubjectDonut({ subjects, overall, lang }: { subjects: readonly ProgressSubject[]; overall: number | null; lang: Lang })` — empty or null overall → `c.noSubjects`; otherwise 160×160 SVG donut (stroke segments coloured `#2563eb`, `#8b5cf6`, `#16a34a`, `#60a5fa`, `#f59e0b` cycling; share = `accuracy / sum(accuracies)`, equal shares when sum is 0; `aria-hidden` svg) with centred `overall%` + `c.overall`, and an accessible legend listing colour dot, subject name (current lang with fallback, else `Section {code}`) and accuracy.
- `ProgressOverview({ metrics, trend, subjects, overall, targetExam, coverage, lang })` — four tiles (`grid gap-4 sm:grid-cols-2 xl:grid-cols-4`): count (`CalendarCheck2`, blue tint), avg accuracy (`CheckCircle2`, emerald), best accuracy (`Trophy`, amber), improvement (`TrendingUp`, emerald/rose/slate by sign) with label `c.improvement` and note `c.vsFirstFive`. Values: `${v}%` or `—`; improvement via `formatSignedPercent`. Then `grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]` containing `ScoreLineChart` card (heading `c.scoreTrendTitle`) and `SubjectDonut` card (heading `c.subjectAccuracy`). Then Preparation Progress card: heading `c.preparationProgress`; no target → `c.noTarget` + link to `ROUTES.settings` labelled `c.chooseExam`; target + coverage → exam name, template `c.ofTestsCompleted` with `{attempted}`/`{published}`, progress bar `role="progressbar"` with `math` percent (`bg-emerald-500` on `bg-slate-100`) and `({percent}%)`; target without coverage → `c.noCoverage`.
- `ProgressSubjects({ subjects, chapters, lang })` — subject accuracy card (`c.subjectAccuracy`): per subject label, `c.correctOfAttempted` template, accuracy `%`, bar `role="progressbar"`, empty → `c.noSubjects`; weak chapters card (`c.weakChapters`) with `c.minimum`, empty → `c.none`, desktop `<table>` (columns `c.chapter`, `c.attempted`, `c.correct`, `c.wrong`, `c.skipped`) hidden below `md`, stacked mobile `<ul>` with the same values. Chapter name localized `name_hi`/`name_en`.
- `ProgressTimeAnalysis({ summary, perAttempt, pace, lang })` — if `perAttempt.length === 0` render `c.empty` card; else three tiles (`sm:grid-cols-3`): `c.totalTime` = `formatDuration(summary.totalTimeSec)`, `c.avgPerTest` = `formatDuration(avgPerTestSec)` or `—`, `c.avgPerQuestion` = `formatDuration(avgPerQuestionSec)` or `—`; `grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]`: Time per test card (`c.timePerTest`) lists up to the 10 provided attempts newest first with localized title, IST date, `formatDuration(timeTakenSec)`, `c.questionsCount` template, `c.avgSecondsPerQuestion` template (or `—` when null), bar width `timeTakenSec / maxTimeTakenSec * 100`; Question pace card (`c.questionPace`): if `summary.totalQuestions === 0` → `c.noPaceData`, else each bucket from `pace` with localized bucket label (`c[key]`), `count (share%)`, bar width share.
- `Progress({ data, lang }: { data: ProgressViewData; lang: Lang })` where `ProgressViewData` is the progress subset passed by Dashboard: `{ view: 'progress'; tab: ProgressTab; ... }` union of the four tab shapes matching `loadDashboard` output (Task 6). Renders `<h1>{c.progressTitle}</h1>`, `<p>{c.progressIntro}</p>`, tab `<nav aria-label={c.progressTabs}>` with four `<Link href={progressTabHref(tab)}>` items (labels from `c.overview`, `c.subjectWise`, `c.testHistory`, `c.timeAnalysis`), active link `aria-current="page"` with blue text + `border-b-2 border-blue-600`, all `min-h-[44px]`, nav scrolls horizontally on mobile (`overflow-x-auto`, inner `flex min-w-max`). Renders the matching tab component; `test-history` renders `<AttemptsTable attempts={data.attempts} lang={lang} title={null} />`.

**Layout values pinned:** page cards use `site-card`, headings `text-lg font-extrabold text-slate-900`, tiles `site-card p-4` with icon tile `grid h-11 w-11 shrink-0 place-items-center rounded-xl` + `bg-blue-50 text-blue-700` / `bg-emerald-50 text-emerald-700` / `bg-amber-50 text-amber-700`; tile value `text-2xl font-extrabold`, label `text-xs font-bold text-slate-700`. Subject donut card heading + donut centred `mx-auto`; legend `mt-4 space-y-2 text-sm`.

- [ ] **Step 1: Add failing SSR tests** in `tests/unit/dashboard.test.ts` (mock `next/navigation` as already done):
  - `ScoreLineChart`: 10 points renders `role="img"`, no `<title`, sr-only ordered list with `T1`…`T10` and each title; empty points renders `No attempts yet.` and no `<svg`.
  - `SubjectDonut`: two subjects (right 3 attempted 4, right 2 attempted 4), overall 62.5 renders `62.5%`, `Overall`, both localized names, `75%` and `50%`; empty renders `Attempt a test to see subject accuracy.`.
  - `ProgressOverview` empty: metrics `{count:0,avgAccuracy:null,bestAccuracy:null,improvement:null}`, `trend: []`, `subjects: []`, `overall: null`, `targetExam: null`, `coverage: null` → markup has no `NaN`, contains `No attempts yet.`, `Attempt a test to see subject accuracy.`, `Choose a target exam to track paper coverage.`, `Choose exam`, and `—`.
  - `ProgressOverview` populated: metrics count 20, avg 72.5, best 78, improvement 12; coverage `{attempted: 8, published: 20, percent: 40}`, target `{slug:'rrb-ntpc-graduate', name:'RRB NTPC Graduate'}` → contains `20`, `72.5%`, `78%`, `+12%`, `8 of 20 Tests Completed`, `(40%)`, `role="progressbar"`.
  - `ProgressTimeAnalysis` with one attempt whose `avgSecPerQuestion: null`, `summary: { totalTimeSec: 0, avgPerTestSec: 0, avgPerQuestionSec: null, totalQuestions: 0 }`, all-zero pace → no `NaN`, contains `No per-question timing recorded yet.` and `—`; empty `perAttempt: []` renders `No attempts yet.`.
- [ ] **Step 2: Run `npx vitest run tests/unit/dashboard.test.ts`** — expect import failures.
- [ ] **Step 3: Implement the six components** with the signatures and pinned copy.
- [ ] **Step 4: Re-run the test, `npm run typecheck`, and `npx eslint src/components/dashboard`** — pass.
- [ ] **Step 5: Commit** `git add src/components/dashboard/ScoreLineChart.tsx src/components/dashboard/SubjectDonut.tsx src/components/dashboard/ProgressOverview.tsx src/components/dashboard/ProgressSubjects.tsx src/components/dashboard/ProgressTimeAnalysis.tsx src/components/dashboard/Progress.tsx tests/unit/dashboard.test.ts && git commit -m "build progress and analytics views"`.

### Task 5: Bookmarks table and preview dialog + SSR tests

**Files:**
- Create: `src/components/dashboard/BookmarksView.tsx`
- Create: `src/components/dashboard/BookmarkDialog.tsx`
- Test: `tests/unit/dashboard.test.ts` (add SSR cases for these two components)

**Interfaces:**
- `BookmarksView({ bookmarks, lang }: { bookmarks: readonly ClientBookmark[]; lang: Lang })`:
  - State: `query`, `subject` (`'all'` default), `test` (`'all'` default), `page` (1), `selected` (`Set<string>`), `dialogItem` (`ClientBookmark | null`), `busy` (boolean), `error` (string | null).
  - Heading `<h1>{c.bookmarks}</h1>` + `<p>{c.bookmarksIntro}</p>`.
  - `bookmarks.length === 0` → `<p className="site-card p-5 text-slate-600">{c.noBookmarks}</p>` only (no filter bar).
  - Otherwise filter bar `flex flex-wrap items-center gap-3`: search `<label className="sr-only" htmlFor="bookmark-search">{c.searchBookmarks}</label>` + input `id="bookmark-search"` with `<Search>` icon and `placeholder={c.searchBookmarks}`, `value`, `onChange` sets query + `setPage(1)`, `min-h-[44px]`; subject select `id="bookmark-subject"` with visible `c.subjectFilter` label and options `all` = `c.allSubjects` + `bookmarkFilterOptions(...).subjects`; test select `id="bookmark-test"` with `c.testFilter`, `all` = `c.allTests`, options from `.tests`. Both selects `min-h-[44px]`.
  - `filtered = filterBookmarks(bookmarks, { query, subject, test }, lang)`; `paged = paginateBookmarks(filtered, page, 5)`; `pageOptions = bookmarkFilterOptions(bookmarks, lang)`.
  - Selection toolbar when `selected.size > 0`: `role="status"` text templated `c.selectedCount` and button `c.removeSelected` (`site-button-secondary min-h-[44px]`, disabled while busy). Clicking confirms via `window.confirm(c.removeSelectedConfirm` template with n)`, then sequentially `await fetch(API_ROUTES.bookmarks + '?questionId=' + encodeURIComponent(id), { method: 'DELETE' })` for each selected id; on any non-ok/invalid JSON set `error` to `c.error`; on success clear selection, `router.refresh()`. Show `error` in `role="alert"`.
  - Filtered empty (`filtered.length === 0 && bookmarks.length > 0`): card with `c.noMatchingBookmarks` + button `c.clearFilters` that resets query/subject/test to empty/all/all and page 1.
  - Desktop table `hidden md:table w-full text-sm` inside `site-card overflow-hidden`: header row `border-b border-slate-100 text-left text-xs font-bold uppercase tracking-wide text-slate-600` with checkbox cell (select-all page checkbox, `aria-label={c.selectAllPage}`, checked when every row on page selected, `indeterminate` when some; toggling selects/removes current page ids), then `c.qNo`, `c.questionPreview`, `c.subject`, `c.fromTest`, `c.action`. Each row: cell checkbox `aria-label` from `c.selectBookmark` with preview text; `Q. {qNo}` (`—` when no paper); preview text `plainPreview(bookmarkQuestionHtml(row, lang))` with `line-clamp-2` (`c.missing` when no question); subject label or `—`; test title or `—`; outlined blue `View` button (`border border-blue-200 text-[var(--site-brand)] hover:bg-blue-50 min-h-[44px] px-4 rounded-lg font-bold`, `onClick={() => setDialogItem(row)}`).
  - Mobile list below `md`: `<ul className="divide-y divide-slate-100 md:hidden">` cards with checkbox (44 px hit area), `Q. n`, preview, subject/test, `View` button (`min-h-[44px]`). Same selection.
  - Footer when `bookmarks.length > 0 && filtered.length > 0`: `<p>` from `c.showingBookmarks` template (`{from}`, `{to}`, `{total}`); pagination `<nav aria-label={c.pagination}>` with previous button (`c.previousPage`, ChevronLeft), numbered buttons `1..paged.pageCount` (aria-label `c.pageNumber` with n, `aria-current="page"` on active, active `bg-blue-600 text-white`, inactive `border border-slate-200 bg-white text-slate-700`), next button (`c.nextPage`, ChevronRight); all `min-h-[44px] min-w-[44px]`, disabled at ends.
  - When `dialogItem` set, render `<BookmarkDialog item={dialogItem} lang={lang} onClose={() => setDialogItem(null)} onChanged={() => router.refresh()} />`.
  - Checkbox hit areas: wrap input in `<label className="inline-flex h-11 w-11 cursor-pointer items-center justify-center">`; input `h-4 w-4`.
- `BookmarkDialog({ item, lang, onClose, onChanged }: { item: ClientBookmark; lang: Lang; onClose: () => void; onChanged: () => void })`:
  - `<dialog ref={dialogRef} id="bookmark-dialog" role="dialog" aria-modal="true" aria-labelledby="bookmark-dialog-title" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === dialogRef.current) onClose(); }} onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-2xl overflow-auto rounded-2xl p-0 backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm">`. `useEffect` calls `dialog.showModal()` on mount, returns cleanup closing and restoring `previousFocus` (same pattern as `CbtSubmitModal`).
  - Inner `site-dialog p-6 space-y-4`: `<h2 id="bookmark-dialog-title">{c.bookmarkPreview}</h2>`; meta line `Q. {qNo} · Subject · From Test` when paper present; passage `<RichText html={passage}/>` before question; question `<RichText html={questionHtml} questionProse className="font-bold" />` (or `<p>{c.missing}</p>`); diagram `<Image unoptimized width={480} height={270} className="max-w-full h-auto" src={q.imageUrl} alt={c.image} />` when present; `<ol className="list-decimal pl-6 space-y-2">` options in original order via `<RichText html={option} questionProse />`; note form `<textarea name="note" maxLength={500} defaultValue={item.note ?? ''} className={field}>` labelled `c.note`; Save button (`POST ${API_ROUTES.bookmarks}`, JSON `{ questionId: item.question_id, note: textarea || null }`, shows `c.saved` / `c.error` in `role="status"`/`role="alert"`, `router.refresh()` on success); Remove bookmark button (`DELETE ${API_ROUTES.bookmarks}?questionId=...`, on success `onChanged()` then `onClose()`); Close button (`c.close`, `onClose`). All buttons `min-h-[44px]`. Disable actions while busy. `useRouter()` from `next/navigation`.
  - Localization choices match existing convention: `hi = lang === 'hi' && Boolean(q?.textHi)` etc. for question/passage/options; subject/test labels via `bookmarkSubjectLabel`/`bookmarkTestTitle`.

- [ ] **Step 1: Add failing SSR tests** in `tests/unit/dashboard.test.ts`:
  - `BookmarksView` fixture (2 rows: one complete with `qNo: 18`, subject `General Awareness`, test title `Mock Test 05`, Hindi text, note; one with `question: null, paper: null`): markup contains `Bookmarks`, `Your saved questions for quick revision.`, placeholder `Search in bookmarks...`, `All Subjects`, `All Tests`, `Q. No.`, `Question (Preview)`, `Subject`, `From Test`, `Action`, `Q. 18`, `General Awareness`, `Mock Test 05`, `View`, `Showing 1–2 of 2 bookmarked questions`, and `—` for the empty row; empty array renders `No bookmarks yet.` and no filter input.
  - `BookmarkDialog` with Hindi fixture (`question.textHi = '<b>हल करें</b>'`, `optionsHi = ['दो', 'एक']`, `note = 'Revise <later>'`) via `renderToStaticMarkup`: contains `<b>हल करें</b>`, options order दो before एक, `maxlength="500"`, escaped `Revise &lt;later&gt;`, `Remove bookmark`, `Close`, `Save`.
- [ ] **Step 2: Run `npx vitest run tests/unit/dashboard.test.ts`** — expect import failures.
- [ ] **Step 3: Implement `BookmarksView` and `BookmarkDialog`.**
- [ ] **Step 4: Re-run tests, `npm run typecheck`, `npx eslint src/components/dashboard`** — pass.
- [ ] **Step 5: Commit** `git add src/components/dashboard/BookmarksView.tsx src/components/dashboard/BookmarkDialog.tsx tests/unit/dashboard.test.ts && git commit -m "build bookmarks table and question preview dialog"`.

### Task 6: Server data, routes, rail and shell wiring

**Files:**
- Modify: `src/server/dashboard-pages.ts`
- Create: `src/app/dashboard/progress/page.tsx`
- Modify: `src/app/dashboard/weak-chapters/page.tsx` (server redirect)
- Modify: `src/components/dashboard/DashboardSidebar.tsx`, `src/components/dashboard/Dashboard.tsx`, `src/components/dashboard/Overview.tsx`
- Modify: `tests/unit/dashboard.test.ts` (remove obsolete old-Dashboard-bookmarks test now replaced by Task 5 tests)

**Server interfaces (`src/server/dashboard-pages.ts`):**
- `DASHBOARD_VIEW_ROUTES`: replace `weakChapters` with `progress: ROUTES.dashboardProgress`; `DashboardView` follows.
- `loadDashboard(view: DashboardView, progressTab?: string | string[])`: auth redirect `next` uses `progressTabHref(resolveProgressTab(progressTab))` for `progress`, otherwise the view route.
- Extract `subjectRows(rows, catalog): ProgressSubject[]` (same aggregation as existing dashboard branch, now including `right`, labels via `sectionLabels` + `catalog.sectionsByExam`) and `coverageFor(rows, catalog, profile): { targetExam: ProgressTargetExam | null; coverage: ProgressCoverage | null }` (same logic as existing dashboard branch); reuse in `'dashboard'` and progress `'overview'`.
- `'dashboard'` return adds `right` to each subject row via `subjectRows`; everything else unchanged.
- Remove `'weakChapters'` case. Add cases:
  - `'progress'` overview → `{ view, profile, tab: 'overview', metrics: { count, avgAccuracy, bestAccuracy, improvement }, trend, subjects, overall, targetExam, coverage } as const`. `avgAccuracy = averageAccuracy(accuracies, accuracies.length)`, `bestAccuracy` max rounded to 1 decimal or null, `improvement = accuracyImprovement(rows.slice().reverse().map(r => r.accuracy))`, `trend` = newest 10 attempts reversed to oldest→newest `{ id, accuracy, titleEn, titleHi, submittedAt }`, `overall = overallAccuracy(subjects)`.
  - `'subject-wise'` → `{ view, profile, tab, subjects, chapters } as const`; chapter read selects `chapter_id,attempted,correct,wrong,unattempted,chapters!inner(name_en,name_hi)` (zod chapter schema gains `correct: z.number()`), filtered `attempted >= 5`, `rankChapters`.
  - `'test-history'` → `{ view, profile, tab, attempts: compareAttempts(rows).map(toClientAttempt) } as const`.
  - `'time-analysis'` → `{ view, profile, tab, summary, perAttempt, pace } as const`; dedicated RLS select `id,time_taken_sec,responses_json,submitted_at,mock_tests!inner(title_en,title_hi)` ordered by `submitted_at desc, attempt_no desc, id`, `readRows` paginated; `responseEntry = z.object({ t: z.number() })`, `responses_json = z.record(z.string(), responseEntry)`; times = all `Object.values(responses_json).map(e => e.t)`; summary `{ totalTimeSec: sum(time_taken_sec), avgPerTestSec: rows.length ? sum/rows.length : null, avgPerQuestionSec: times.length ? sum(times)/times.length : null, totalQuestions: times.length }`; `perAttempt` newest up to 10 rows with `questionCount = Object.keys(responses_json).length`, `avgSecPerQuestion = entries.length ? mean(entries.t) : null`; `pace = paceBuckets(times)`.
- `'bookmarks'`: rows read unchanged; Drizzle loader returns `question content` (unchanged public projection) and paper links (`mock_test_questions` inner join published `mock_tests` + `exam_sections` on `section_id`, columns matching `BookmarkPaperLinkLike`); select via `pickBookmarkPapers(papers)`; return `{ view, profile, bookmarks: ClientBookmark[] }` where `paper` = `{ qNo: position, subjectCode, subjectNameEn, subjectNameHi, testSlug, testTitleEn, testTitleHi }` or `null`; `question` = projected question or `null`. Only open the Drizzle connection when bookmark rows exist; run the two selects sequentially inside one `withDb`.
- Page `src/app/dashboard/progress/page.tsx`: `export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> })` → `const { tab } = await searchParams; return <Dashboard data={await loadDashboard('progress', tab)} />;`
- `weak-chapters/page.tsx`: `redirect(progressTabHref('subject-wise'))`.
- `DashboardSidebar`: `ACTIVE_HREF` maps `dashboard`, `tests`, `progress: ROUTES.dashboardProgress`, `bookmarks`, `settings`. Desktop rail order: Home (`ROUTES.home`, `Home`), Dashboard, My Tests, Bookmarks, PYQs (`ROUTES.pyqs` = `ROUTES.rrbNtpcGraduatePyq`, `ScrollText`), Reports (`ROUTES.dashboardProgress`, `TrendingUp`), Settings, then full `SignOutButton`. No group headings, no My exams/Explore items, no Profile (Phase 3). Mobile pills: Dashboard, My Tests, Bookmarks, Reports, Settings + compact logout. Keep user card, active `aria-current="page"`, solid brand active style, min-h 44.
- `Dashboard.tsx`: remove old `SavedQuestion`; bookmarks branch renders `<BookmarksView bookmarks={data.bookmarks} lang={lang} />`; progress branch renders `<Progress data={data} lang={lang} />`; remove weakChapters branch; keep `Settings` + `useSave` and tests/settings branches. `viewHeading` no longer needs bookmarks/weakChapters (tests/settings only; or inline headings).
- `Overview.tsx`: Details link `href={progressTabHref('subject-wise')}` (import from `@/lib/dashboard-progress`), remove `ROUTES.weakChapters` usage.
- `tests/unit/dashboard.test.ts`: delete the old test "renders saved notes and Hindi rich text without changing option order" (superseded by Task 5's `BookmarkDialog`/`BookmarksView` tests); keep `compareAttempts`/`rankChapters` and all new SSR tests.

- [ ] **Step 1: Update `routes.ts` only if not already done; implement server + pages + rail/shell changes.**
- [ ] **Step 2: Run `npm run typecheck`, `npm run lint` (0 errors), `npx vitest run tests/unit`** — all pass.
- [ ] **Step 3: Commit** `git add src/server/dashboard-pages.ts src/app/dashboard/progress/page.tsx src/app/dashboard/weak-chapters/page.tsx src/components/dashboard/DashboardSidebar.tsx src/components/dashboard/Dashboard.tsx src/components/dashboard/Overview.tsx tests/unit/dashboard.test.ts && git commit -m "wire progress analytics and bookmark table into the dashboard"`.

### Task 7: E2E/audit updates, build, preview, docs

**Files:**
- Modify: `tests/e2e/dashboard.spec.ts`
- Modify: `tests/audit/site-ui.spec.ts` (add `ROUTES.dashboardProgress` to `routes`, keep `ROUTES.weakChapters`)
- Modify: `docs/build/DEVIATIONS.md`, `docs/build/PROGRESS.md`

**E2E fixture changes (`tests/e2e/dashboard.spec.ts`):**
- `paths` includes `ROUTES.dashboardProgress` plus existing four.
- `test_attempts` rows include all `attempt` schema fields: `score`, `accuracy`, `correct`, `wrong`, `unattempted`, `submitted_at`, `test_id`, `id`, `chapter_summary_json: [{ sectionCode: 'A', attempted: 10, right: 8 }]`, `time_taken_sec: 3000`, `responses_json: { q1: { t: 45 }, q2: { t: 20 } }`, `mock_tests: { slug: 'sample', title_en: 'Practice test', title_hi: 'अभ्यास परीक्षा', total_marks: 100, exam_id: 'exam-1', kind: 'full' }`.
- `user_chapter_stats` row gains `correct: 4`.
- Assertions: for `ROUTES.dashboardProgress` expect `main h1` text `Progress & Analytics` and 4 tab links; follow `?tab=subject-wise` → `Algebra` visible; `?tab=test-history` → `Practice test`; `?tab=time-analysis` → `Total time`; `/dashboard/weak-chapters/` lands on `/dashboard/progress/?tab=subject-wise` with `Algebra`; bookmarks still shows `No bookmarks yet.`; Hindi toggle in subject-wise shows `बीजगणित`. Keep overflow `scrollWidth <= width` and screenshot checks per path.
- `tests/audit/site-ui.spec.ts` adds `ROUTES.dashboardProgress` (guest redirect still matches `/login/?next=`).

**Docs entries:**
- `DEVIATIONS.md` Phase 2 section: image-only mockups for panels 5–6; rail alignment (Profile deferred to Phase 3, Phase 1 group labels/extra links removed, Reports = `/dashboard/progress/`, weak-chapters redirects to Subject-wise); real exam subject names instead of mockup sample subjects; bookmarks page size 5, bulk Remove selected toolbar (not shown in mockup), full paper titles in From Test, `—` fallback without paper; donut shares proportional to subject accuracy and fixed palette, y-axis 0–100%; improvement = newest up-to-5 vs earliest up-to-5 non-overlapping; Preparation Progress uses target-exam paper coverage; Time Analysis layout has no mockup and derives per-question timings from `responses_json.t`; unit spacing/tablet stacking.
- `PROGRESS.md`: new dated Phase 2 entry with what shipped and gate results.

**Verification steps:**
- [ ] **Step 1:** Update e2e/audit tests; run `npx playwright test --list` and `npm run typecheck`, `npm run lint` (0 errors).
- [ ] **Step 2:** `npm run test` — expect all unit tests pass plus only the 6 pre-existing DB-less `tests/integration/attempts.test.ts` failures (no local Postgres). Do not weaken tests.
- [ ] **Step 3:** `NEXT_BUILD_CONCURRENCY=1 npm run build` — exit 0; verify `/dashboard/progress` route listed.
- [ ] **Step 4:** Local preview with `qa-audit/tools/fake-supabase.mjs` (extend untracked fixture with bookmarks from real published question IDs via read-only queries, correct chapter stats, time rows) on dev server port 3010; Playwright checks: all progress tabs, weak-chapters redirect, bookmarks table/filter/search/pagination/View dialog/Save note/Remove bookmark/Bulk remove (mock API or real local? Use route interception for DELETE/POST path verification), 1440×900 and 390×844 light + dark, Hindi 360×800; zero console/page errors, zero horizontal overflow. Save screenshots under `qa-audit/evidence/dashboard-phase2/`. Revert `tsconfig.json` if dev touched it; stop dev server.
- [ ] **Step 5:** Append `DEVIATIONS.md` + `PROGRESS.md`; `git status --short` to confirm no `qa-audit/` staged; commit `git add docs/build/DEVIATIONS.md docs/build/PROGRESS.md tests/e2e/dashboard.spec.ts tests/audit/site-ui.spec.ts && git commit -m "update dashboard e2e coverage and phase 2 docs"` (docs/tests may be folded into earlier commit if already staged; do not push).
