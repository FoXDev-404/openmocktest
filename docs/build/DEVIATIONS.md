# UI deviations

Every change from a mockup's markup or classes is logged here with a reason.
Unlogged deviations are bugs.

## WCAG 2.2 AA semantic color and border tokens

| File / Target | Deviation | Reason |
|---|---|---|
| `src/app/globals.css`, `src/app/theme.css`, `src/components/home/study.css` | Added semantic status (`--status-success-bg`, `--status-success-bg-hover`, `--status-success-text`, `--status-success-fill`, `--status-danger-bg`, `--status-danger-text`), chart (`--chart-bar-muted`), and control-border (`--site-control-border`) tokens in `:root` and `html[data-theme="dark"]`, plus a `@media (forced-colors: active)` border safeguard. Applied `--site-control-border` to `.site-field`, `.site-button-secondary`, `.study-search`, and dark-mode `:is(select, input, textarea)` while keeping `--site-subtle-border` for decorative card hairlines. | Satisfies WCAG 2.2 SC 1.4.3 (>= 4.5:1) and SC 1.4.11 (>= 3.0:1, G207/G209) across light and dark themes without altering DOM structure, element IDs, or Tailwind 3.4 dependencies. |
| `src/components/status/StatusIndicators.tsx`, `src/components/cbt/CbtRunnerOverlay.tsx`, `src/components/cbt/CbtBlueprintLanding.tsx` | Replaced `bg-emerald-500`/`bg-emerald-600`, `bg-rose-500`/`bg-rose-600`, `text-emerald-600`, `text-rose-600`, and `border-slate-400` on CBT palette tiles, legend swatches, marks labels, and submit buttons (`#cbt-open-submit`, `#cbt-submit-side`) with `--status-success-bg` (`#047857`, 5.48:1), `--status-success-bg-hover` (`#065f46`, 7.68:1), `--status-danger-bg` (`#be123c`, 6.29:1), `--status-success-text`, `--status-danger-text`, and `--site-control-border`. | Remediates 2.54:1–3.77:1 contrast failures on CBT controls and status swatches to >= 5.48:1 (WCAG 2.2 SC 1.4.3, G18). |
| `src/components/result/QuestionReview.tsx`, `src/components/dashboard/ReportSolutionsTab.tsx` | Replaced `bg-[#10B981]` (2.54:1) and `bg-emerald-600` (3.77:1) on correct-answer letter badges with `bg-[var(--status-success-bg)]` (`#047857`, 5.48:1) and wrong-answer badges with `bg-[var(--status-danger-bg)]` (`#be123c`, 6.29:1). | Meets WCAG 2.2 SC 1.4.3 (>= 4.5:1, G18) for small option indicator badges in light and dark themes. |
| `src/components/home/TypingWidget.tsx` | Replaced `text-emerald-600` (3.60:1), `text-rose-600` on `bg-rose-100` (3.91:1), and `bg-emerald-500` (2.06:1) with `--status-success-text` (5.24:1 light / 12.16:1 dark), `--status-danger-text` (5.24:1 light / 7.63:1 dark), and `--status-success-fill` (4.45:1 light / 5.45:1 dark). | Meets WCAG 2.2 SC 1.4.3 (>= 4.5:1) for live typing accuracy/character feedback and SC 1.4.11 (>= 3.0:1) for benchmark progress fills. |
| `src/components/hub/ContactReportForm.tsx`, `src/components/home/ExamExplorer.tsx` | Replaced `border-slate-200` (1.18:1–1.23:1) on form inputs, selects, textareas, secondary buttons, and `#hubSearchInput` with `border-[var(--site-control-border)]` (4.55:1–4.76:1 light, 4.09:1 dark). | Meets WCAG 2.2 SC 1.4.11 (>= 3.0:1, G209) for interactive form boundaries. |
| `src/lib/contrast-tokens.ts`, `src/components/dashboard/ScoreTrend.tsx`, `src/components/dashboard/SubjectDonut.tsx`, `src/components/dashboard/ProgressOverview.tsx` | Centralized `SUBJECT_DONUT_PALETTE` (replacing `#60a5fa` and `#f59e0b` with `#0284c7` and `#b45309`), switched non-latest `ScoreTrend` bars from `bg-blue-200` (1.42:1) to `bg-[var(--chart-bar-muted)]` (3.68:1 light / 6.52:1 dark), and switched `ProgressOverview` fills from `bg-emerald-500` (2.32:1) to `bg-[var(--status-success-fill)]` (5.01:1 light / 7.16:1 dark). | Meets WCAG 2.2 SC 1.4.11 (>= 3.0:1, G207) for dashboard data visualizations in both light and dark modes. |

## Step 34 — Student accounts

- No mockup. Reused admin cards, buttons and form styles for a searchable student list, profile, recent saved attempts and staff changes. The two activity lists stack on narrow screens. Only Super Admin sees the edit form.
- Isolated browser fixtures appear in `design/diffs/admin/students-1440.png` and `design/diffs/admin/students-390.png`.

## Step 33 — Admin usage analytics

- No mockup. The admin overview reuses dashboard card, button and table styles for student totals, a separate 24-hour guest receipt count and activity by exam. The daily chart adds metric and date-range buttons, a keyboard-accessible day slider, an expandable data table and a CSV download.
- Local browser captures use isolated fixtures in `design/diffs/admin/usage-1440.png` and `design/diffs/admin/usage-390.png`.

## Step 32 — Guest submissions and question reports

No mockup for the Contact form or the admin inbox. The form keeps the preview, copy and email options. A separate submit button and storage notice let guests send reports directly. A disabled fieldset prevents edits while sending. The inbox uses dashboard cards, filters and notes with wrapping text on narrow screens. Verified links open the existing Question Bank editor.

## Step 31 — Typing passages

No mockup for the admin editor. It reuses the builder's form, review and history controls. Reviewers see the proposed passage beside the current one. On small screens the panels stack. On the public typing widget, a language selector appears beside the existing duration control only when both languages have passages. It locks during a run. The passage and input carry their language attribute. Original timer, input and results IDs are unchanged.

## Step 30 — Daily Quiz calendar

No mockup for the admin calendar. The admin sidebar links to a dashboard card with a seven-column IST calendar. At narrow widths, cells keep day numbers and status colors while the selected date shows its full status above the grid. English and Hindi review panels stack on mobile. The public quiz keeps the existing home widget.

## Step 29 — Result and detailed report layouts

The result page retains the mockup's default order and IDs. Reviewed layouts may reorder chapter analysis, diagnostics with practice links and question review. The first ad stays above these sections and the second stays after the second section. The scorecard and social controls remain above the analysis.

No mockup for the dashboard report or analysis editor. The report groups subject and time tables with their review and print controls so the two-column grid stays intact. Editors can move that group relative to chapters and diagnostics. Both pages reuse the optional compact spacing and blue card borders from Step 28. Builder previews show labeled sections without attempt data.

## Step 28 — Dashboard and profile layouts

No mockup for the student dashboard, profile or their builder controls. Default layouts keep the existing cards, spacing and tab order. Editors can reduce top-level spacing from 1.5rem to 0.75rem and add a 4px blue left border to site cards. Profile and Settings share the published navigation order while retaining their own default tabs. The preview uses section labels in place of student data and shows the Profile tab as active.

## Step 27 — Login layout

No mockup for login or its editor. The default keeps the existing result header, footer, navy benefits panel and white sign-in panel. Desktop grid widths and order follow the reviewed layout. The optional Ocean blue palette uses blue-900 and blue-50. Mobile and keyboard navigation always reach sign-in first. The builder uses a labeled column preview to show order and colors without embedding interactive authentication controls.

## Step 26 — Exam hubs, homepage hero and SEO

- Admin settings and previews have no mockup. They reuse the page builder's fields, panels and bilingual controls. Screenshots are in `design/diffs/admin/hub-editor-1440.png` and `hub-editor-390.png`.
- A custom homepage hero adds a language button, language attributes and wrapping for editorial text. The search button width is capped to leave space for input. Default copy keeps the original layout. See `design/diffs/admin/hero-390.png`.
- Published hub layouts can reorder the existing practice and guide groups and insert CMS blocks. Navigation, section IDs and original group styling stay intact. An empty catalog can omit guide content. There is no mockup for custom arrangements.

## Step 25 — Practice pages, images and expandable answers

No mockup for CMS media or standalone practice page layouts. The default Daily Quiz and Typing Test pages keep the home widgets and existing guides in their original order. The editor can reorder those two sections and insert reviewed bilingual cards. Optional images use the same rounded corners as the cards. Native disclosure controls let readers open and close answers with a keyboard. The editor and public layouts share the same renderer. See `design/diffs/admin/media-1440.png` and `media-390.png`.

## Step 24 — Visual page builder

No mockup for the editor or dashboard. The editor uses existing admin cards and controls. The preview renders bilingual content cards with the public component and names built-in sections, keeping student information out of the admin canvas. Desktop and mobile captures are in `design/diffs/admin/cms-1440.png` and `cms-390.png`.

The initial homepage follows the unchanged home mockup order. Reviewed layouts may reorder the explorer, features, practice tools and community, with each ad attached to its existing preceding section. The hero, featured strip, navigation and FAQ stay in place. Added cards use site colors and a local language switch. Dashboard cards follow the student's language. Its welcome, sidebar and tools retain their original components.

## Step 23 — Imported SSC shift counts

No mockup. Paper builder keeps the existing section controls and adds bilingual guidance about imported counts. Sections missing from the original shift display “Not in source” to distinguish them from unfinished sections. See `design/diffs/admin/shift-1440.png` and `shift-390.png`.

## Step 22 — Paper review and withdrawal

No mockup. Paper builder reuses the admin review buttons, status panel and reason field. A withdrawal is explicitly labelled at each review stage, with confirmation before stopping new attempts. Local captures are in `design/diffs/admin/review-1440.png` and `review-390.png`.

## Step 21 — Mock and PYQ builder

No mockup. The bilingual builder uses the existing admin cards, form controls and question bank styles. Section and question arrows support keyboard and touch reordering. The compact student preview uses the CBT question renderer and numbered navigation inside the private editor. It omits the timer, submission and grading so preview answers stay local. Desktop and mobile captures are in `design/diffs/admin/paper-1440.png` and `paper-390.png`.

## Step 17 — FAQ release status and bilingual publication

The admin FAQ card (no mockup) shows recent releases and offers role-gated retry
and rollback. The homepage accordion keeps its original classes and IDs. A published
translation appears immediately below its English question using the same row with
`lang="hi"`. Both rows feed FAQPage structured data. The accordion carries
`data-faq-release` for public verification. The original configuration has five
rows and the translated edition has six.

## Step 16 — Homepage FAQ review (no mockup)

The admin panel adds an FAQ link and a bilingual draft editor with a side-by-side
preview, stacked on mobile. The preview shows the expanded question and answer
using the homepage FAQ card tokens. Role-specific actions, review feedback, queue
status and the latest 25 events sit inside the admin card. The public accordion
and its structured data still read the deployed homepage configuration.

## Step 15 — Admin panel foundation (no mockup)

The protected `/admin/` page reuses the result header/footer, dashboard grid, card
tokens, theme and sign-out controls. It adds a role summary, responsive section
navigation and published catalog counts. Only the Super Admin sees the team form
and the latest 25 role changes. English and Hindi labels live in `staffCopy`.

## Home header — Sign In replaces Start Free Mock (16 December 2026)

| File / Target | Deviation | Reason |
|---|---|---|
| `src/components/home/HomeHeader.tsx` | The desktop and mobile-drawer `Start Free Mock` CTA (`href="#exams"`) is replaced by a `Sign In` button linking to `/login/`. The `site-header-cta` class string and arrow icon are unchanged; only the href and label changed. | Requested by the owner on 16 December 2026. The hero and `#exams` section still provide the mock-start path, and the optional Google sign-in needs a persistent header entry point. |
| `design/parity-map.json` | The home `ignore.text` list now ignores `Start Free Mock`. | The mockup text is intentionally absent after the change above. No other parity ignore was modified. |

## Sign-in page — image-only mockups (16 December 2026)

The owner supplied `Sign in, PC@2x.png` and `Sign in, mobile@2x.png`. They live outside `design/` and there is no HTML, so every class string below is inferred from the images and checked against screenshots at 1440×900, 390×844 and 360×800 in `qa-audit/evidence/login-review/`. The page reuses the home/result tokens (`--site-navy`, `--site-brand`, Plus Jakarta Sans) and the shared header/footer.

| File / Target | Deviation | Reason |
|---|---|---|
| `src/app/login/LoginForm.tsx` | Full-bleed 54/46 split instead of a rounded card in a `max-w-5xl` container: the navy panel touches the header, the page edges and the footer, and the white column holds a centred 400 px block. No border, radius or shadow. | The PC mockup shows a flush split with no container. |
| `src/app/login/LoginForm.tsx` | On screens below `lg` the sign-in card comes first and the navy panel second; in the DOM the card is also first, and the panel is placed in column 1 with `lg:order-1`. | The mobile mockup puts the card above the panel. Keeping the card first in the DOM also puts the only `h1` first for screen readers. |
| `src/app/login/LoginForm.tsx` | Each benefit row ends with four dots, one filled amber (`#fbbf24`); the element is `aria-hidden`. The mockup fills positions 2, 4, 1 and 3 for the four rows. | The dots are a decorative motif from the mockup with no product meaning. They replace the lucide icons of the previous version. |
| `src/app/login/LoginForm.tsx` | The Google button is white with a 2 px navy border and navy label; the guest action is solid navy. The Google badge is the four-colour mark inside a `bg-slate-100` circle. | The mockup shows an outlined Google button and a filled guest button. Its badge is a small grey circle; the multicolour mark is kept because it is the Google brand asset. |
| `src/app/login/LoginForm.tsx` | The panel kicker ("OPTIONAL ACCOUNT") is gone, and the trust line moved from the panel into the card below a divider. The panel heading is a `<p>`, not an `h2`. | Neither appears on the panel in the mockup. One `h1` (`#login-title`) keeps the heading order valid. |
| `src/lib/i18n.ts` | Added `loginTitle` ("Sign in") and changed `loginHelp` ("Save your test history and bookmarks.") and `loginTrust` ("No OTP, no spam calls. Google sign-in only."); removed `loginPanelKicker`. | Copy follows the mockup exactly. The header CTA keeps its own `navSignIn` ("Sign In"). |
| `src/app/login/LoginForm.tsx` | Dark mode has no mockup. The split uses `bg-[var(--site-navy)]`, `border-[var(--site-navy)]` and `text-[var(--site-navy)]`, which the theme file already remaps, so the panel lightens to `#1b3860` and the outlined button inverts. | Light-only mockups; keeping the existing remaps is the least surprising behaviour. |
| `src/lib/login.ts` + `#login-guest` | The guest action resolves through `guestHrefFor`: `/dashboard`, `/dashboard/*`, `/login`, `/login?…` and off-site `next` values fall back to `/`. | The previous text link sent guests back to the protected route they came from, which middleware redirected to `/login/` again — a dead end. |
| `src/app/login/page.tsx` | A signed-in visitor is redirected to `safeNext(next)`; with no `next` they land on `/dashboard/`, and a `next` pointing at `/login` becomes `/`. | Showing a sign-in form to someone who already has a session is a dead end; a bare "Sign In" click has no destination, so the dashboard is the useful one. The redirect rides on the existing `serverClient()` session read and fails open if Supabase is unreachable. |
| `src/app/login/LoginForm.tsx` | The failure alert takes focus on mount and the Google button keeps `aria-busy` while disabled. | `role="alert"` content present in the first HTML is not reliably announced after an OAuth return. |

## CBT chapter practice and readability

- The running exam uses the shared OpenMockTest wordmark and a two-row toolbar on narrow screens. The controls stay in view while the question and palette scroll. Question navigation returns to the question panel.
- Timed shift papers omit the section syllabus above each question. Chapter drills display the selected chapter in the exam language. The question and answer renderer rejoins single extraction breaks in running prose while preserving paragraph breaks and lists.
- Chapter practice offers the published English and Hindi drills on one page. There was no mockup for the language chooser.
- The retained CBT mockup reports a 2.84% desktop runner difference against the 2% threshold. The mobile fixture toolbar is 94 px high with the new branding and 107 px high in the mockup. The visual assertions and threshold are unchanged.
- The CBT brief follow-up keeps the branded toolbar visible, adds viewport and safe-area spacing, and puts the mobile palette behind an explicit control. Expanded palette buttons and confirmation actions use 44 px minimum touch targets. Confirmation dialogs use native modal focus, and leaving a running test requires confirmation. Practice topic chips read the active question's chapter label. Timed papers keep the label hidden. The baseline mockup and visual assertions are retained.
- The blueprint badge, language summary and language FAQ show the actual published language when a paper is available only in Hindi or English. The bilingual mockup copy still applies to the bilingual English view.
- The narrow CBT uses a native section selector to keep long section names inside the viewport. At larger widths, section buttons wrap as needed.
- The previous-year paper and drill metadata row shows the active question's chapter in the requested language in the old section chip position. The subject stays in the section navigation. A missing chapter label leaves the chip hidden, and full mock simulations keep chapter hints hidden.

## Step 5 — Login

| Page | Deviation | Reason |
|---|---|---|
| `/login/` | No mockup. Superseded on 16 December 2026 by the split-panel sign-in page above, which replaced the compact card and its navy accent stripe; login-specific copy is still in the EN/HI dictionary. | Step 5 adds an optional sign-in flow. |
| Login navigation and footer | The Sign In link points to the form. Navigation uses the result header's mobile menu and language switcher. The footer lists the configured exam hubs and omits the example result route. | The login page serves all exams. Exam-specific highlights and the sample scorecard URL belong to the result mockup. |

## Step 1 — design tokens

| File | Deviation | Reason |
|---|---|---|
| `src/app/globals.css` | `body` / heading font families use `var(--font-inter)`, `var(--font-display)` and `var(--font-devanagari)` instead of literal `'Inter'` / `'Plus Jakarta Sans'` / `'Noto Sans Devanagari'`. | Fonts are loaded with `next/font/google` (required by the build spec), which generates hashed family names exposed only through CSS variables. The stacks, weights and fallbacks are unchanged. |
| `tailwind.config.ts` | The home and result `navy` palettes are merged into one scale: 950 `#0B1120`, 900 `#0F172A`, 800 `#1E293B`, 700 `#1E4376`. | Tailwind cannot hold two different `navy-900` values. The result page uses arbitrary hex classes (`[#0F2544]`, `[#16335B]`) rather than `navy-*`, so no rendered colour changes. |
| `src/app/globals.css` | The result mockup's `body` rule is included after the home rule, so the body font stack carries the Devanagari fallback site-wide. | Both mockups define `body` with the same background and text colour; retaining both would be a CSS conflict. The extra fallback only affects Devanagari glyphs. |
| `src/app/globals.css` | Mockup `<style>` blocks are concatenated into one global stylesheet (home, attempt, result) rather than scoped per page. | The selectors are all page-specific utility classes (`.hero-surface`, `.toast-animate`, etc.) or intentional globals (scrollbar, AdSense, print). Scoping them would change specificity. |
| `src/app/layout.tsx` | Hub and CBT pages will render with Inter. | `FEATURE_PARITY.md` section 2 explicitly says the hub and attempt mockups use the system sans; Inter is the closest site font. |
| `design/home-weekly-alt.html` | Kept as a reference-only mockup; not wired into routes/parity. | The build spec names `openmocktest_com_free_government_exam_mock_tests.html` as `design/home.html`. The extra upload was not in the four-mockup set. |
| `src/app/globals.css` | Added a `:root` fallback block for `--font-inter`, `--font-devanagari`, `--font-display` and `--font-mono`. | `npm run design:css` compiles this shared stylesheet for the standalone mockups, where `next/font` does not run. Without literal fallbacks the font variables are empty and the mockups would not render in Inter / Plus Jakarta Sans. In the app, `next/font` overrides the variables on `<body>`. |

## Step 12a — Home port (pulled forward)

| File | Deviation | Reason |
|---|---|---|
| `src/components/home/HomeAdSlot.tsx` | Wraps `ClsSafeAdSlot`, but when `NEXT_PUBLIC_ADSENSE_CLIENT` is unset it renders the mockup's 90px dashed placeholder instead of nothing. | `ClsSafeAdSlot` returns `null` without a client, which removes both reserved ad bands and shifts the page. Dev/CI/parity keep the mockup layout; production with a client still renders only `ClsSafeAdSlot`. |
| `src/config/exams.ts`, `src/types/domain.ts` | Cards carry the mockup's `mockCount` ("45+ Mocks"), `pyqTag`, and `trending` labels. | `FEATURE_PARITY.md` section 3 says use real DB counts and hide the pill at 0. Steps 2–3 (DB/catalog) are not built; the labels are required by the mockup/parity and marked temporary in `ExamHub`. They are replaced when hub counts are queryable. |
| `src/config/home.ts` | Daily-quiz questions and the typing passage are static copies of the mockup fixture. | `/api/daily-quiz`, `/api/daily-quiz/check`, and `/api/typing/score` arrive in Steps 6/12. The widget stays guest-first and is replaced by the API-backed version; no client grading or writes are added. |
| `src/components/home/WeeklyBanner.tsx` | Countdown targets the next Sunday 21:00 IST (UTC+5:30) instead of the mockup's local-time demo timer. | Required by `FEATURE_PARITY.md` section 3 and `BUILD_STEPS.md` Step 12. |
| `src/components/home/CommandPalette.tsx` | Adds combobox/listbox ARIA (`role`, `aria-activedescendant`, `cmd-option-*` ids) around the mockup's generated rows. | Keyboard and screen-reader support required by `BUILD_STEPS.md` Step 12; the visible class strings are unchanged. |
| `src/components/home/*` | Internal links navigate normally instead of intercepting clicks to show the mockup's preview toast; palette Enter pushes the selected route. | `AGENTS.md` and `FEATURE_PARITY.md` section 3 list the preview navigation toast as mock-only. The toast cannot ship, so links must perform the real navigation it stood in for. |
| `src/components/home/HomePage.tsx` | The whole home tree is a client component so the hero/explorer share search state and the palette/drawer can open. | The page still prerenders statically (build output `○ /`); only interaction needs the client boundary. No data fetching is added. |
| `src/config/hero-preview.ts` | The 3 preview questions ship with answers. | Explicit product exception in `AGENTS.md` rule 3 for the home hero marketing preview. |
| `vitest.config.mts` | Limits `npm run test` to `tests/unit` and `tests/integration`; before this, Vitest loaded the Playwright specs and failed. | The two runners use incompatible globals. Playwright remains on `npm run parity` / `npm run visual` / `npm run test:e2e`. |

## Step 7 — CBT Page (`design/attempt-cbt.html`)

| File / Target | Deviation | Reason |
|---|---|---|
| `src/app/[examSlug]/mock-test/[setSlug]/page.tsx`, `src/app/[examSlug]/previous-year-question-papers/[paperSlug]/page.tsx` | Adds `robots: { index: false, follow: false }` metadata and omits the mockup's AdSense leaderboard section and curated affiliate book cards. | Required by `AGENTS.md` Rule 7 (no ads on timed CBT routes; crawlable `noindex`). |
| `src/components/cbt/CbtBlueprintLanding.tsx` | Stage 1 renders sections, question counts, and topics dynamically from `PaperPayload` (with `CBT Question Palette Symbols` in place of the mockup's `Difficulty Distribution` 34%/52%/14% chart) and renders a `Part D Subject` toggle when `partDVariant` questions exist. | `AGENTS.md` Rule 7 forbids hardcoded sample 32-chapter / difficulty percentages; `PaperPayload` carries `ExamPatternSection[]` and `partDVariant` only. |
| `src/components/cbt/CbtBlueprintLanding.tsx`, `src/config/exams.ts` | Stage 1 footer renders the configured exam hubs and internal `SOCIAL_ROUTES` instead of static mockup `.html` / external channel URLs. | Required by `AGENTS.md` UI Fidelity Rule 8 (`src/config/exams.ts` + `src/config/routes.ts`). |
| `src/components/cbt/CbtRunnerOverlay.tsx` | Stage 2 omits the inline `#cbt-result-view` scorecard and submits to `/api/attempts/submit/` (signed-in) or `/api/attempts/grade/` (guest) before navigating to `/result/[testSlug]/`. | `BUILD_STEPS.md` Step 7 & `FEATURE_PARITY.md` §5 replace `#cbt-result-view` with `/result/[testSlug]/` (Step 8). |
| `src/components/cbt/CbtRunnerOverlay.tsx` | Question metadata shows `Section: ...` and `PYQ` / `CBT Live` instead of `Chapter: ...` and difficulty (`Easy`); timer chip uses amber before shifting to rose at `<= 120s`; candidate strip displays signed-in name or `Guest Aspirant (Zero-OTP)`; bottom bar adds `← Previous` (`#cbt-prev`) and `min-h-[44px]` touch targets on option and action buttons. | `PaperPayload` intentionally omits pre-submit chapter/difficulty metadata (`AGENTS.md` Rule 3); `BUILD_STEPS.md` 7b requires the timer color shift, dynamic candidate strip, `Previous` button, and 44px a11y touch targets. |
| `design/parity-map.json`, `tests/parity/parity.spec.ts`, `tests/visual/visual.spec.ts` | `attempt-cbt` intercepts `/api/mocks/*/paper/` with a safe fixture from `tests/fixtures/attempt.json`; `visual.spec.ts` captures Stage 1 viewport (`fullPage: false`, masking the hero demo paragraph, `#hero-saved-box`, and `#chapter-breakdown > div.grid`) and Stage 2 (`#cbt-overlay` open after `[data-launch-cbt]`, masking the timer pill `#cbt-header-controls > div`, `#cbt-q-stopwatch`, and mobile `< 1024px` `#cbt-runner-view > div:first-child`) at `1440x900` and `390x844`. The 2% visual diff limit is unchanged. | Stage 1 on the mockup displays hardcoded 100-Q/32-chapter demo numbers + fake `Difficulty Distribution` (`34%/52%/14%`) + Stage 3 `#cbt-result-view` + AdSense, while on mobile Stage 2 the required `← Previous` button, `min-h-[44px]` targets, and `Section:` metadata alter left-column wrapping cleanly logged above. |
| `src/components/cbt/CbtBlueprintLanding.tsx`, `src/components/cbt/CbtRunnerOverlay.tsx` | For dataset papers with a fixed source language, the existing language-toggle controls remain in the DOM but are disabled and show “English only” or “Hindi only.” | The English and Hindi editions have independent question order and keys; enabling a toggle would display incorrect or absent content. Legacy bilingual tests retain the original toggle behavior. |

## Step 8 — Result Page Core (`design/result.html`)

| File / Target | Deviation | Reason |
|---|---|---|
| `src/components/ResultHeader.tsx`, `src/components/ResultFooter.tsx` | Adds optional `userName` (signed-in avatar pill linking to `/dashboard/`) and `activeNavHref` (`ROUTES.mockTests` on result pages); footer renders from `src/config/exams.ts` instead of the mockup's stale hub labels (`/bssc-inter-level/`, `/ssc-steno/`, `/up-police-constable/`, `/up-police-si/`). | Required by `FEATURE_PARITY.md` §6 (`Sign In` or avatar when signed in) and `AGENTS.md` UI Fidelity Rule 8 (`src/config/exams.ts` canonical hubs). |
| `src/components/result/ResultAdSlot.tsx` | Wraps `ClsSafeAdSlot` and renders the mockup's `min-h-[100px]` dashed placeholder (with a `60px` inner box) when `NEXT_PUBLIC_ADSENSE_CLIENT` is unset. | Keeps dev/CI/visual layout CLS-matched to `design/result.html` Slot #1 without altering production `ClsSafeAdSlot`. |
| `src/components/result/ResultCoreView.tsx` | Omits `#profile-switcher-group` and hard-coded `PROFILES`, replacing the control strip left slot with carried-over `Re-Attempt Test` and `More {Exam} Tests →` links; displays `#localstorage-pill` (`Loaded from saved attempt` / `Saved Account Attempt`), hides `#kpi-percentile` when `null`, genericizes the YouTube score-band label (`Cross Cutoff`), uses canonical `testPath` / `SOCIAL_LINKS` URLs, and shows a toast for PNG Download/Customize until Step 9 builds the 1080×1080 canvas modal. | Required by `BUILD_STEPS.md` Step 8 (`lines 352-358`); lower-half `#chapterwise-section`, diagnostics, question review, and Canvas modal ship in Step 9. |
| `design/parity-map.json`, `tests/parity/parity.spec.ts`, `tests/visual/visual.spec.ts` | `result` intercepts `/api/mocks/*/paper/` and seeds `omt:result:ssc-gd-full-practice-set-1` from `tests/fixtures/result.json` (`PROFILES.balanced`); `parity` ignores omitted `#profile-switcher-group`, stale mockup footer slugs/social URLs, and Step 9 lower-half/modal items; `visual` captures Step 8 bands (`header`, `kpis`, `social`, `ad1`) cleanly at `1440x900` and `390x844` within the unchanged 2% limit. | Separates Step 8 top-half visual checks cleanly from Step 9 lower-half components and the hero `#localstorage-pill` height delta (`hidden` in unseeded mockup). |

## Step 9 — Result analysis and exports

| Area | Deviation | Reason |
|---|---|---|
| Chapter report and diagnostics | Section labels, counts, recoverable marks, and recommendations use the actual paper and published catalog. Missing drill links fall back to chapter PYQs. Missing timestamps hide the video link. The daily card links to the quiz without a sample duration or question count. | The mockup assumes a specific SSC paper, upcoming set, and video library. |
| Review | Uses the submitted questions with rich text and optional diagrams, collapsible explanations, and a bookmark action. Older saved results without answer selections show an unavailable label. | Review supports full papers, guest sign-in prompts and blank explanations. |
| Scorecard | A native dialog provides focus management and Escape dismissal. Guest profile fields start blank. The canvas adapts the title, benchmark, totals, and sections to the graded test. | The sample profile and fixed marks apply only to the mockup. |
| Typography and verification | The result route loads the mockup font weights. Diagnostics use system headings and the banner uses the mockup font stack. Visual tests align fractional screenshot origins and compare the table, rankings, diagnostic, streak, second ad and review options; the diagnostic's recovery sentence is masked because its value is derived from each attempt. | Prevents inherited home heading styles and one-pixel capture rounding differences. The second ad uses the same development spacer as the first. |

## Step 10 — Dashboard (no mockup)

The four protected pages reuse the result header, footer, main container, colors and card styles. The dashboard adds bilingual navigation, a score chart, lists, editable notes, profile fields and a native confirmation dialog for permanent deletion. The chart shows percentage scores for the latest 20 attempts on visible papers, oldest first. The list shows raw marks and same-paper changes, newest first. Summary cards and comparisons include older attempts.

There is no dashboard HTML baseline. The isolated browser test captures all four views at 1440 and 390 pixels in `design/diffs/` and checks for horizontal overflow. Existing mockup thresholds are unchanged.

## Step 11 — Exam hubs, lists, SEO and legal

| Area | Difference and reason |
|---|---|
| Recruitment details | The user selected CEN 06/2025. The NTPC hero replaces the December countdown with the completed 16–27 March 2026 CBT 1 window and marking facts. The notification, selection stages, eligibility ranges, second diagnostic question, filters and FAQs reflect this cycle. The DOB tool checks the six displayed categories. Special cases require the official notice. See the [RRB exam notice](https://www.rrbcdg.gov.in/uploads/2025/06-NTPCG/062025NTPCG-CBT1_ObjectionTracker.pdf), [deadline amendment](https://www.rrbcdg.gov.in/uploads/2025/06-NTPCG/062025NTPCG-Corrigendum1.pdf) and [recruitment notice](https://www.rrbcdg.gov.in/uploads/2025/06-NTPCG/062025NTPCG-CEN.pdf). |
| Navigation and tests | The header CTA gap is 4 px to match the reference width with local fonts. The search dialog mounts on demand. The breadcrumb uses the global listing. The footer uses the configured 16 hubs, social redirects and five informational pages. The explorer shows matching and total published counts. Actual CBT links replace the demo modal, hard-coded attempts, affiliate links, scores and toast. A server check grades the five diagnostic answers. The calculator is an independent what-if tool. |
| Ads | Two reserved bands use ClsSafeAdSlot when the corresponding hub slot is configured. Configure NEXT_PUBLIC_HUB_AD_SLOT_1 and NEXT_PUBLIC_HUB_AD_SLOT_2 along with the client. The requested ads.txt publisher example is commented out until configured. |
| Other pages (no mockup) | Other exam hubs use four groups, a quick launch and catalog section data. Listings reuse hub cards. Chapter PYQs use the ad-free CBT runner. Legal and directory pages reuse the shared header and footer. Contact directs users to the configured Facebook group. Dashboard and result have loading screens. Public slug routes wait for validation before streaming so unknown exams return HTTP 404. |
| Search indexing | Only /api/ is disallowed, as requested. Login, dashboard, result and CBT pages remain crawlable with noindex. Published test links appear on catalog pages. Individual CBT URLs stay outside the sitemap. |
| Verification | The read-only HTML contains a different notice, test inventory, FAQ and navigation. Parity checks the 24 fixture titles against the original, then compares shared elements and separately checks the revised areas. A render test exercises all 24 cards and their links. Visual comparisons cover the header, readiness card, CBT 1 table, planner, calculator heading and syllabus grid at both widths, with full app captures for review. Static bands use a layout origin rounded to the nearest pixel on both sides before painting. The 2% limit and dimension checks are unchanged. |

## Step 12 — Home practice tools and standalone pages

| Area | Difference and reason |
|---|---|
| Home cards | Published full and subject mock counts replace approximate counts. A zero count hides the mock label, and the PYQ label appears only for hubs with published PYQs. Footer groups come from the exam configuration. Internal page links use default prefetch. External social redirects keep prefetch disabled. |
| Daily Quiz | The home widget reads today's three published questions in IST and checks answers on the server. The standalone page adds EN/हिंदी with English fallback. Both render optional passage, image and sanitized rich text. The result share link opens the standalone quiz. Only the first signed-in attempt is recorded. |
| Typing | The 30-second exercise uses the first available English passage ordered by difficulty and ID, up to 2,000 characters. Normal spaces and wrapping prevent the original passage from overflowing on mobile. The footer states the actual duration. No 10- or 15-minute mode is advertised. |
| Typing records | The user approved replacing client-reported WPM with passageId, text and elapsedMs. The server checks length and duration, computes metrics from the stored passage and enforces the existing speed ceiling. Only the metrics, user and timestamp persist. Guest text stays local. The elapsed time remains browser-reported. |
| Standalone pages (no mockup) | Both tools reuse the home cards with hub navigation and footer. The typing portal link returns home on the standalone page. Missing content, retry and failed-save states replace demo data. |
| Verification | Playwright supplies quiz, passage and catalog data from home.json. The browser reference uses exact counts, a 30-second label and wrapping spaces. The original HTML stays unchanged. Tests compare the full page at both widths and check for horizontal overflow. |

## Shared site chrome — Cross-page theme request

| Area | Deviation | Reason |
|---|---|---|
| Home, exam hub, CBT blueprint, and result header/footer | Shared `BrandLockup`, navy header/footer surfaces, and cobalt primary header actions replace the page-specific logo marks and chrome colors. Page-specific hero, assessment, and secondary accent colors remain intact. | The user requested consistent branding, headers, footers, and theme colors across pages. Mockups remain unchanged; visual tests are not masked and their 2% threshold is not altered. |
| Shared brand mark | The supplied home HTML header's blue checkmark, dark inset, and blue-to-emerald border are reused as an SVG in all `BrandLockup` sizes, including the CBT toolbar. | The user requested the logo from the supplied HTML. |
| Home header | Desktop controls and navigation switch at the same `lg` breakpoint; the drawer is available below it. | Keeps navigation reachable at tablet widths. |
| CBT blueprint and unavailable/loading screens | The active breadcrumb and mobile start bar use blue. The loading and unavailable states reuse the shared result header/footer around a light status card. | Keeps CBT entry points visually consistent even when a paper is missing or still loading. |
| NTPC exam explorer | With published Undergraduate papers, the explorer uses a shared NTPC heading and shows an Undergraduate PYQs filter. | CEN 06/2024 has its own papers and uses the existing NTPC hub alongside CEN 06/2025. |

Structural parity passed on all four mockups. The built-in browser confirmed the shared colors and
65 px header on ten routes and the home drawer at 856 px. The unchanged visual test still reports
these differences against the original mockups; screenshots are saved in `design/diffs/`.

| Screenshot | 1440×900 | 390×844 |
|---|---:|---:|
| Home, full page (primarily footer) | 7.20% | 9.59% |
| Exam hub header | 10.55% | 10.74% |
| Result header | 6.01% | 9.08% |
| CBT blueprint (header and mobile start bar) | 2.02% | 7.17% |

The subsequent site-wide UI audit consolidated the public, account, result and CBT blueprint chrome into `SiteHeader` and `SiteFooter`. The shared footer uses one set of groups and labels across pages. Search, language selection, sign-in, dashboard links and CBT entry controls remain in their existing page flows. The live CBT uses the same navy in its compact toolbar. The shared surface tokens apply to cards, controls, tables and dialogs, and the error and 404 views use the same chrome. The mockups remain unchanged. See [the site UI audit](SITE_UI_AUDIT.md) for coverage and screenshot locations.

Desktop CBT Stage 2 (`1.22%` at `1440×900`) and the individually compared content sections on `exam-hub` and `result` stayed below 2% (aside from the `result` mobile `social` `358×984` vs `358×960` height wrap difference). On mobile (`390×844`), however, CBT Stage 2 reported **44.68%** (`147054/329160` pixels) in the masked full-viewport check because the vertical mobile reorder (`shrink-0` question pane before the palette) pushed the palette down below the viewport fold relative to the mockup.

- The CBT runner uses a single vertical scroll area below the desktop breakpoint. The question and answer controls appear before the palette, which previously consumed the narrow viewport.

- The home feature strip links to the RRB NTPC Graduate CBT-1 English paper for 16 March 2026, Shift 1. The SSC GD event countdown and rank claim are removed because the strip now features a previous-year practice paper.

## Step 13 — Production readiness, assets, and parity/visual reconciliation

| File / Area | Deviation | Reason |
|---|---|---|
| `public/images/`, `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` | The enriched NTPC edition bundles its 12 diagram PNGs under `public/images/<folder>/qNNN.png` for Worker `ASSETS`. Questions without an image carry a null URL. | This deployment serves bundled diagrams until an R2 image host is configured. See `docs/DEPLOY.md`. |
| `src/components/SiteFooter.tsx` | Replaces `className="capitalize"` on `SOCIAL_ROUTES` links with explicit `SOCIAL_LABELS` (`telegram: 'Telegram'`, `youtube: 'YouTube'`, `whatsapp: 'WhatsApp'`, `facebook: 'Facebook'`). | CSS `capitalize` rendered `Youtube` and `Whatsapp` instead of proper brand casing (`YouTube` / `WhatsApp`). |
| `FEATURE_PARITY.md` §3 & §4 countdowns | Both mockup countdown checklist items remain unchecked (`- [ ]`): Home weekly Sunday 21:00 IST countdown (`WeeklyBanner.tsx`) and Exam Hub hero countdown (`#cd-days`, `#cd-hours`, `#cd-mins`, `#cd-secs` in `Ntpc.tsx`). | Intentionally replaced: Home features the RRB NTPC 16 March 2026 Shift 1 paper strip (logged above), and the NTPC Hub replaces the December countdown with completed 16–27 March 2026 CBT-1 exam window facts (logged in Step 11). |
| `design/parity-map.json`, `tests/support/hub-fixture.ts`, `tests/support/home-fixture.ts` | Updates `parity` ignore lists and fixture assertions for approved shared chrome (`SiteFooter` 28 links computed via `CANONICAL_FOOTER_LINK_COUNT` and `YouTube`/`WhatsApp` labels), removed home countdown IDs (`cdDays`, `cdHrs`, `cdMin`, `cdSec`), the replaced NTPC feature strip href (`/rrb-ntpc/previous-year-question-papers/graduate-2026-03-16-shift-1-en/`), stale mockup footer headings/links, and `.site-button` `min-height: 2.75rem` alignment on `#heroSearchGoBtn` and `#typing a[href="/typing-test/"]`. | Removes false-positive failures caused by the documented `SiteHeader`/`SiteFooter` and NTPC strip updates while keeping `npm run parity` (`4/4` pages, `0` missing items) enforcing all active page contracts. |
| `tests/visual/visual.spec.ts` | Keeps `DIFF_LIMIT_PERCENT = 2` unchanged while updating capture scoping/alignment (`#21`, `#22`): `screenshotLocator` temporarily sets `position: relative` on sticky `<header>` elements during capture so `SiteHeader` never occludes scrolled sections (`#social-loop-heading`, `#chapterwise-section`); `home` checks 8 content bands (masking `#heroCbtTimer` and the `-mt-10` `WeeklyBanner` overlap `main > section:nth-of-type(2)`); `exam-hub` checks 5 content bands (excluding replaced `header`); `attempt-cbt` Stage 1 masks `header` (+ mobile cobalt bottom bar `< 1024px`) and Stage 2 mobile (`390×844`) applies the documented vertical scroll layout (`overflowY: auto`, `flex: 0 0 auto` runner pane, `flexShrink: 0` `<aside>`) to check `stage2-toolbar`, `stage2-tabs`, and `stage2-palette` (masking dynamic header badges/lang/timer and candidate strip); `result` checks 9 content bands (excluding `header`) and on `< 640px` masks `#social-loop-heading` with `48px` mockup heading height (`overflow: hidden`) for the `-24px` display-font wrap difference (`Plus Jakarta Sans` 2 lines vs mockup `system-ui` 3 lines). | Separates documented global chrome replacements, sticky capture overlap, display-font line-wrap delta, and mobile CBT vertical reorder from real content regressions so every content section is pixel-checked at `<= 2%`. |

Final Step 13 verification (`PLAYWRIGHT_PRODUCTION=1`, `npm run parity` 4/4 exit 0, `npm run visual` 4/4 exit 0, `DIFF_LIMIT_PERCENT = 2`, max diff `1.91%`):

| Page | Viewport | Checked regions & pixelmatch diff |
|---|---|---|
| `home` | `1440×900` | `hero` 0.05%, `exams` 0.15%, `ad-top` 0.00%, `bento` 0.03%, `practice` 0.67%, `community` 0.16%, `ad-bottom` 0.00%, `faq` 0.01% |
| `home` | `390×844` | `hero` 0.09%, `exams` 0.19%, `ad-top` 0.00%, `bento` 0.05%, `practice` 1.47%, `community` 0.31%, `ad-bottom` 0.00%, `faq` 0.03% |
| `exam-hub` | `1440×900` | `diagnostic` 0.17%, `pattern` 0.37%, `planner` 0.04%, `calculator` 0.00%, `syllabus` 0.04% |
| `exam-hub` | `390×844` | `diagnostic` 0.53%, `pattern` 0.82%, `planner` 0.06%, `calculator` 0.00%, `syllabus` 0.04% |
| `attempt-cbt` | `1440×900` | `stage1` 1.25%, `stage2` 1.22% |
| `attempt-cbt` | `390×844` | `stage1` 0.87%, `stage2-toolbar` 1.91%, `stage2-tabs` 0.00%, `stage2-palette` 0.09% |
| `result` | `1440×900` | `kpis` 0.00%, `social` 0.82%, `ad1` 0.00%, `chapters` 0.82%, `rankings` 0.31%, `diagnostic` 0.00%, `streak` 1.17%, `ad2` 0.00%, `review-options` 0.00% |
| `result` | `390×844` | `kpis` 0.00%, `social` 0.00%, `ad1` 0.00%, `chapters` 0.30%, `rankings` 0.51%, `diagnostic` 0.02%, `streak` 1.11%, `ad2` 0.00%, `review-options` 0.00% |

## QA Remediation Follow-Up (Post-Step 13)

| Area / Decision | Deviation | Reason |
|---|---|---|
| Canonical URL, OG, AdSense & UTM gating (`A1`, `A3`, `H3`) | Centralized `SITE_URL` (`src/config/site.ts`), added `public/og-image.png`, omitted empty AdSense dashed boxes when `NEXT_PUBLIC_ADSENSE_CLIENT` is unset (`NEXT_PUBLIC_SHOW_AD_PLACEHOLDER=1` opts in), and gated `#utm-inspector-panel` / `btnUtmInspector` behind `NEXT_PUBLIC_ENABLE_UTM_INSPECTOR=1`. | Prevents `localhost` SEO/OG leaks, blank placeholder ad boxes in production, and developer-only UTM chrome on live user scorecards. |
| Truthful counts & navigation (`A2`, `H5`, `M4`, `L2`) | Replaced placeholder marketing copy (`500+ Free Mocks`, `SSC GD Set 1`) with `990+ Free PYQs & Drills` and `Sample • 3 Qs`; hid `Quick Launch` on empty catalogs; added `#chapter-drills` (473 chapter links) on exam PYQ listings and direct chapter links on NTPC Syllabus cards; renamed `navTyping` to `Typing Test`; added `/instagram/` redirect route; updated NTPC explorer heading to `Free RRB NTPC Mocks & Shift-Wise PYQs` when UG papers exist. | Ensures homepage/hub claims match published DB inventory, fixes `Typing-Tool` naming, and connects syllabus/chapter discovery end to end. |
| Light theme, contrast, `360px` & `1024px` chrome (`A4`, `H6`, `M1`, `M2`) | Declared `colorScheme: 'light'`; compacted mobile `BrandLockup`/`ResultHeader` gaps for `360px` fit; tightened `1024px–1279px` header spacing (`globals.css`); added `max-sm:min-h-[44px]` touch targets on mobile pills/tabs/buttons and remediated low-contrast text and Result Telegram CTA (`#229ED9` → `#0284C7`, ≥4.5:1 AA); added dialog Tab focus traps, form labels, and CLS skeletons. | Fixes `360px` header clip, `1024px` nav wrap, `<44px` tap targets, and WCAG AA contrast failures across Home, Hub, Daily Quiz, Typing, and Result. |
| Parity & visual test reconciliation | `design/parity-map.json` ignores `Free RRB NTPC Graduate Mocks & Shift-Wise PYQs` (UG heading), gated UTM elements (`btnUtmInspector`, `utm-inspector-panel`, `utm-links-list`, `utm-link-count`, `utm-link-rows`, `Close ✕`), `adLabel`, `500+ Free Mocks`, `SSC GD Set 1`, `Advertisement`, and `Typing-Tool`. `tests/visual/visual.spec.ts` skips unconfigured ad bands, removes gated `btnUtmInspector` on `result` reference, applies `A4` `#0284C7` Telegram CTA token and `<640px` `44px` button alignment in-memory on reference pages, and uses `position: relative; top` origin rounding on static bands (`DIFF_LIMIT_PERCENT = 2` unchanged). Pre-existing `attempt-cbt` Stage 2 desktop (`2.96%`) & mobile collapsible-palette/tab height differences remain documented per `PROGRESS.md`. | Keeps all structural/pixel regression guards active at `<= 2%` without editing read-only `design/*.html` mockups. |
| QA Audits Round 2 (`CONTENT-01..05`, `UX-01..02`, `UI-01..04`, `BRAND-01..02`, `SEC-01`, `SEO-02..03`, `A11Y-01`, `A11Y-001..002`) | Updated homepage hero/explorer/bento/FAQ copy to distinguish live RRB NTPC shifts/drills from upcoming hubs (`Coming Soon`); removed `SSC GD 2027` chip & `SSC GD Full Set 1` demo label; hid 0-mock explorer tabs and replaced mock CTAs on RRB NTPC when 0 full mocks exist; grouped 162 shift PYQs into 81 shift cards with Graduate-first sorting, level/language/date filters, and 12-item pagination; moved global `SITE_NAV` into `<SiteHeader>` across hubs & blueprint pages with page anchors in sub-nav strip; gated developer `#open-json-btn`/`#json-modal` behind `NEXT_PUBLIC_ENABLE_BLUEPRINT_JSON=1`; added guest question-error report links & `/contact/` form + structured `/privacy-policy/`; replaced `Bilingual CBT` taglines with `Hindi & English`; synced `lang="hi"` on Hindi CBT/result pages and added WAI-ARIA `role="tab"` + keyboard navigation. | Aligns every public claim, navigation bar, metadata/sitemap tag, accessibility landmark/language, and student workflow with live platform inventory across both QA audit reports without altering read-only `design/*.html` mockups. |
| `SEO-01` Policy Constraint (`AGENTS.md` Product Rule 7) | Kept `robots: { index: false, follow: false }` on CBT runner/landing pages (`/[exam]/mock-test/[set]/`, `/[exam]/previous-year-question-papers/[paper]/`, and direct `chapter-*-{en,hi}` drills), `/result/*`, `/dashboard/*`, and `/login/`, while keeping informational EN/HI chapter chooser landing pages (`chapter/<slug>/`) indexable (`index, follow`) and `/rrb-ntpc/mock-test/` in `sitemap.xml` (empty hubs/views return `noindex, follow`). | `AGENTS.md` Product Rule 7 explicitly forbids indexing interactive CBT/result/dashboard/login routes; `tests/e2e/hub.spec.ts` asserts `/rrb-ntpc/mock-test/` presence in `sitemap.xml`. Dynamic paper-level titles/descriptions/OG metadata (`SEO-03`) were still implemented. |
| QA Review Follow-Up (Skepticism Verification) | Tightened `Hero.tsx` subheadline length (`<=3` lines on `390px` keeping `home` hero visual diff `<2%`), removed unmeasured `0.2s`/`under 2s` claims & fixed `79%` scorecard SVG label (`BentoGrid.tsx`), added deduplicated `shifts`/`uniqueDrills` to `getExamPublishedCounts` (`exam-counts:v2`) so `/previous-year-question-papers/` reports `81 Shifts • 473 Drills`, switched PNG scorecard badge (`drawScorecard.ts`) to single-language labels, localized Hindi blueprint subject badges (`CbtBlueprintLanding.tsx`), defaulted generic `HubHeader` CTA to `Live RRB NTPC` (`/rrb-ntpc/`), aligned `recordDailyQuizAttempt` fallback (`daily-quiz.ts`), and split `actionRevision` vs timer `revision` + blueprint adoption + storage error alert in `useCbtStore.ts`/`CbtRunnerOverlay.tsx`. | Fixes residual visual diff, unit double-count, unverified speed claims, generic empty `/mock-tests/` header CTA, and multi-tab timer-tick overwrite edge cases without weakening existing tests (`attempt-cbt` `stage2` pre-existing usability diff vs mockup remains documented). |
| QA Audit Round 2 Closure (Touch Targets, Contrast, Hyperdrive & `lang` Cleanup) | Updated `Explorer.tsx` language filter buttons and empty `Reset Filters` buttons, `ContactReportForm.tsx` mailto/email anchors & form controls, and `CatalogPages.tsx` `/contact/` community/home links to `max-sm:min-h-[44px]`; strengthened `CbtRunnerOverlay.tsx` metadata strip & `#cbt-report-btn` and `CatalogPages.tsx` `/privacy-policy/` updated timestamp from `text-slate-500` to `text-slate-600`; added `document.documentElement.lang = 'en'` unmount cleanup on standalone `DailyQuiz.tsx`; switched `loadDailyQuiz` (`src/server/daily-quiz.ts`) to `hasDatabaseConfig()`. | Closes remaining `<44px` mobile tap targets (`UX-02`/`A4`), meets AA/AAA contrast on white surfaces (`#475569` on `#FFFFFF`), prevents stale `lang="hi"` on client navigation from `/daily-quiz/`, and avoids false `null` Daily Quiz returns on Cloudflare Workers with Hyperdrive (`C1`). Updating `#cbt-report-btn` + metadata strip to `text-slate-600` shifts `attempt-cbt (stage2)` desktop diff from `2.96%` to `3.00%` against unchanged `design/attempt-cbt.html`. |

## 14 December 2026 · Step 13 reliability follow-up

- Result analysis and PNG export use English and Hindi practice-target wording. The data does not establish an official cutoff or qualification. The target uses the configured category where available and otherwise exactly 40% of the maximum. An equal score no longer implies a lead. Existing result IDs and Tailwind classes are retained.
- NTPC search matches stage, level, month, shift and language tokens across metadata without changing card markup or classes.
- The pre-existing active CBT deviation remains. Edge measured 3.03% at 1440×900 against the 2% limit. At 390×844 the toolbar measured 99 vs 107 px, tabs 61 vs 51 px, and palette 521 vs 445 px. Keep the threshold and reference unchanged pending review.

## 15 December 2026 · Step 13 follow-up

- Exam hub and PYQ explorer retain the language-specific links. The grouped NTPC cards add stage, marks, device progress and result actions. New year, shift, device status and sorting selects share the existing toolbar. Reset stays reachable even with matches. These controls extend the mockup at the owner's request.
- CBT and result review links carry the question and source IDs for precise reporting. Contact (no mockup) adds a validated draft, category selector, preview and manual copy fallback. It opens an email client without claiming delivery.
- Result review adds marked and bookmarked filters and local bookmark removal. Guest sign-in messaging distinguishes saving on this device from account storage. Rankings omit nonpositive strengths and fully correct revision candidates.
- The home typing message describes a practice target. Standalone typing (no mockup) adds duration and metrics. Paste and drop feedback is announced. Standalone Daily Quiz shows its scheduled date. The empty state describes IST rather than promising daily publication.

## 15 December 2026 · Redesign, Themes, Revision & Tool Hardening

- **Homepage Hero Redesign (`Hero.tsx`, `HomePage.tsx`, `src/components/home/study.css`)**: Replaced the legacy hero banner and countdown header copy with a `.study-home` / `.study-intro` study workbench featuring `#heroSearchInput`, exam shortcuts, a 2×2 launchpad (Previous papers, Revision, Daily Quiz, Typing Test), live published counts (`16 exam hubs · 81 shifts · 830 chapter drills · 1 mock tests` against the local two-edition DB), and the featured practice strip (`#featured`) beside the interactive `#heroPreviewCard`. Intentionally changes `home (hero)` heights (`1440×649` vs `1440×673` desktop; `390×1255` vs `390×1329` mobile against read-only `design/home.html`); all five other `home` bands pass `<= 2%` (`exams`, `bento`, `practice`, `community`, `faq`), and `DIFF_LIMIT_PERCENT = 2` in `tests/visual/visual.spec.ts` remains unchanged.
- **Site-Wide Themes & `360px` Header Fit (`ThemeSwitch.tsx`, `theme.css`, `layout.tsx`, `SiteHeader.tsx`, `Dashboard.tsx`)**: Added an inline pre-paint theme initializer (`omt:theme`), `<ThemeSwitch />` (`System` / `Light` / `Dark`, `data-theme="light|dark"`), shared `--study-*` CSS variables, dark-mode surface/SVG overrides (including `Dashboard.tsx` score chart strokes/labels), and `hidden sm:inline-flex items-center` on `.site-header-cta` in `src/app/not-found.tsx`, `src/app/error.tsx`, and `src/app/[examSlug]/previous-year-question-papers/chapter/[chapterSlug]/page.tsx` (matching `HubShell.tsx` and `ResultHeader.tsx`) so `360px` pages stay `<= 360px` wide with `<ThemeSwitch />`.
- **Revision Notebook (`/revision/`, no mockup)**: Added guest spaced-repetition workspace (`src/app/revision/`, `src/components/Revision.tsx`, `src/lib/revision.ts`, `src/app/api/revision/route.ts`, `src/app/revision/revision.css`) using `.study-*` tokens and `ResultHeader`/`ResultFooter`; added `ROUTES.revision` to `SiteFooter.tsx` (updating `CANONICAL_FOOTER_LINK_COUNT` from `29` to `30` in `tests/support/home-fixture.ts` and `tests/support/hub-fixture.ts`) and `Revision Notebook` to `HOME_TOOLS` in `src/config/home.ts`. Supports exam/subject/chapter/filter tabs, guest bookmark toggles, manual `Mark revised` (`omt:revision:done:v1:`), live server-side option grading (`POST /api/revision/`), and `html[lang]` unmount reset. *(Subsequent canonical NTPC track split increased `CANONICAL_FOOTER_LINK_COUNT` to `31`: `1 + 17 + 8 + 5` in `tests/support/home-fixture.ts:6-7`; `tests/support/hub-fixture.ts` was later retired.)*
- **Hub Tools (`Calculator.tsx`, `Notification.tsx`)**: Fixed `right` deduction during normalized mark calculation (`setStage(1)`), bound controlled `#calc-cat` value, added `#calc-reset`, and added strict calendar validation (`isValidCalendarDate`) + `role="status"` announcements in `#dob-result`.
- **Retained CBT Visual Deviation (`attempt-cbt` `stage2`)**: Unchanged at `3.03%` desktop (`39239/1296000` pixels at `1440×900` vs `2%` limit) and three `390×844` height differences (`stage2-toolbar 99 vs 107`, `stage2-tabs 61 vs 51`, `stage2-palette 521 vs 445`).

## 15 December 2026 · RRB NTPC Graduate Hub, Listings & Detail Pages (no mockup)

- **Dedicated `/rrb-ntpc-graduate/*` Routes (`no mockup`):** Built `/rrb-ntpc-graduate/`, `/rrb-ntpc-graduate/pyq/`, `/rrb-ntpc-graduate/mock-test/`, `/rrb-ntpc-graduate/pyq/[slug]/`, and `/rrb-ntpc-graduate/mock-test/[slug]/` using shared `--study-*` light/dark tokens (`theme.css`, `graduate.css`), `ResultHeader`/`ResultFooter`, and reusable public paper/catalog loaders (`src/lib/ntpc-graduate.ts`, `src/server/ntpc-graduate.ts`), leaving `/rrb-ntpc/` (`Ntpc.tsx`) intact for Undergraduate coverage and `exam-hub` parity (`<= 1.64%`, `4/4` parity).
- **Direct Language Launch & Honest Inventory (`AGENTS.md` Rules 3 & 7):** Added `?start=1` auto-launch support in `CbtPageClient.tsx` paired with compact `English | हिन्दी` selectors beside every `Attempt` / `Start Test` button (`PaperActionRow.tsx`), clickable titles to indexable SEO detail pages (showing pattern, distribution, related shifts, and `PublicQuestion[]` previews without leaking answer keys or explanations), and honest empty states paired with live Graduate chapter drills (`ChapterDrillRow`) where full mocks or CBT 2 shifts have `0` published DB records. `/rrb-ntpc-graduate/mock-test/` emits `robots: noindex, follow` while `0` full mocks exist.

## 15 December 2026 — Canonical NTPC track refactor: legacy hub retirement

- **Legacy `/rrb-ntpc/` hub retired (no mockup for canonical hubs):** The DB catalog slug stays `rrb-ntpc`, but public NTPC URLs are the Graduate/Undergraduate tracks (`/rrb-ntpc-graduate/*`, `/rrb-ntpc-undergraduate/*`, `.../{pyq|mock-test}/{slug}/attempt/`). `/rrb-ntpc/` and `/previous-year-question-papers/` now `permanentRedirect` (308) to the Graduate hub/listing. The unreachable `view === 'hub' && slug === 'rrb-ntpc'` branch in `CatalogPages.tsx` (no `rrb-ntpc` entry in `EXAM_HUBS`), its dead FAQ-schema block, and the legacy-only `Ntpc.tsx` + `Diagnostic`/`Calculator`/`Pattern`/`Syllabus`/`Notification`/`Faq` widgets were deleted; the diagnostic API route is unchanged. `TestCard`'s NTPC full-mock label check now matches `rrb-ntpc(-|$)` DB/public slugs.
- **`exam-hub` parity/visual retired, not retargeted:** `design/parity-map.json` keeps `exam-hub` at `built: false` (route `/rrb-ntpc/`). Retargeting it to `/rrb-ntpc-graduate/` would compare the old `design/exam-hub.html` mockup against a hub built from a different (no-mockup) design and fail structurally, so the `hubReference`/`checkHub` wiring (`tests/support/hub-fixture.ts`, deleted) and the `exam-hub` visual bands were removed instead. `home`/`attempt-cbt`/`result` parity and visual checks are unchanged. The `tests/fixtures/exam-hub.json` file is retained because `tests/unit/hub.test.ts` uses it to render `Explorer`.
- **E2E rewritten to canonical routes:** `tests/e2e/hub.spec.ts` and the NTPC sections of `tests/e2e/qa-fixes.spec.ts` now drive `/rrb-ntpc-graduate/` + `GraduateHubClient`/`GraduateCatalogClient` selectors, direct `a.grad-launch-btn` attempt URLs, canonical `/attempt/` blueprint launches, `exam=rrb-ntpc-graduate` contact prefill, and the `SITE_NAV`-only mobile drawer. Scoring, answer-key-leak, reload/multi-tab, SEO, and home-interaction coverage is preserved.
- **Home/result parity assumptions updated for canonical NTPC split:** `design/parity-map.json` ignores the mockup's combined `NT Railways RRB NTPC CBT 1 & CBT 2 ... 50 Mocks` card text, `Railways (3)`, and `All Exams (16)` for `home` (the app now renders separate Graduate/Undergraduate cards with real counts, 17 hubs / 4 railways), and the legacy `/previous-year-question-papers/` + `/ssc-gd/previous-year-question-papers/...` hrefs for `result` (app links the canonical `/pyq/` routes). No app markup changed for this entry.
- **Home visual `exams` band taller by one NTPC card:** DB-less visual recheck (15 December 2026) shows `home (exams)` at `1440x1167` vs mockup `1440x1086` desktop and `390x3064` vs `390x2983` mobile — the separate Undergraduate card from the canonical split. The `hero` height delta is the previously logged redesign deviation; `home (practice)` at `390x844` measured `2.04%` in a dev-server run (Next.js dev indicator in frame), so a production-mode visual recheck is still pending. Thresholds unchanged; visual gate remains exit `1` alongside the pre-existing `attempt-cbt` `stage2` deviation.

## 16 December 2026 - Wave 0 CPU remediation (Workers Free)

- **Prerendered pages now bypass the NextServer (`open-next.config.ts`):** Added `staticAssetsIncrementalCache` plus `enableCacheInterception: true`. Cached pages are served from Workers Static Assets with `cache-control: s-maxage=31536000, stale-while-revalidate=2592000` instead of `s-maxage=31536000`. Measured on a scratch Worker running the same commit: `/about/` 27.1 ms to 3.86 ms, `/` ~68 ms to 4.94 ms, `/rrb-ntpc-graduate/` ~68 ms to 4.87 ms, with 50/50 concurrent requests returning 200 and zero `exceededResources`. CSP, HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy and Permissions-Policy are byte-identical to production. Evidence: `qa-audit/evidence/wave0/cpu-lab-results.md`.
- **ISR is frozen by design:** The static-assets incremental cache is read-only, so the `revalidate = 3600` exports on catalog pages can no longer revalidate. Catalog content is fixed at build time and refreshes on the next deploy. This matches the existing workflow (imports are followed by a deploy) but means a newly published paper does not appear until the next deployment. Pages with `dynamicParams = true` and no `generateStaticParams` still render on demand and remain over the 10 ms CPU budget (39.6 to 95.7 ms measured); prerendering them is Wave 0b.
- **Workers Logs enabled (`wrangler.jsonc`):** Added `observability.enabled = true` so invocation exceptions are retained. Previously `observability` was `null` and `logs.workersLogs` returned zero rows, which is why the 672 HTTP 500 responses could not be attributed.

## 16 December 2026 - Wave 0b paper prerendering (Workers Free)

- **Paper detail pages are prerendered at build time:** `generateStaticParams` on both NTPC `pyq/[slug]` and `mock-test/[slug]` routes now emits canonical base slugs (24 graduate + 57 undergraduate shift cards) via `src/server/static-params.ts`. At request time these pages are served from Workers Static Assets through cache interception (measured ~4 ms CPU) instead of being rendered in the Worker (95.7 ms, killed by the 10 ms free-tier budget). Non-canonical slug variants still resolve through `dynamicParams` and redirect as before. Content is frozen at build time, like the 0a change.
- **Static generation concurrency capped at 2 (`next.config.ts`):** `experimental.staticGenerationMaxConcurrency` defaults to 2 (override with `NEXT_BUILD_CONCURRENCY`). Generating ~1,074 pages at Next's default concurrency of 8 aborts the build (SIGABRT / heap OOM) on the 8 GB build host. This trades build duration for memory; on a larger builder, raise it instead of editing code.
- **Chapter pages remain dynamic (deferred, not redesigned):** the 946 chapter pages (473 slugs x 2 tracks) are not prerendered in this build because the full 1,074-page build aborts on this host even at concurrency 2. Chapter pages passed the verification sweep (their CPU was previously spent on paper renders), but at 42.5 ms measured CPU they remain unsafe under sustained load. Restore chapter `generateStaticParams` (slugs from `getChapterDirectories('rrb-ntpc')`) on a >=16 GB builder.

## 16 December 2026 - Wave 0b attempt pages (Workers Free)

- **CBT attempt pages are prerendered; `?lang=` is applied client-side:** the NTPC attempt routes no longer read `searchParams` on the server (which forced dynamic rendering at 39.6 ms CPU). They prerender for the 81 canonical shift cards and are served through cache interception. `CbtPageClient` reads `?lang=` on mount: for a bilingual payload it switches UI language; for separate en/hi tests it switches to the server-provided `alternateTestSlug` payload. `?start=1` direct launch behavior is unchanged.
- **Behaviour preserved, one subtlety:** attempt-page metadata is now generated without a language (generic title), because metadata can no longer depend on the query string. Attempt pages are `noindex`, so this has no SEO effect. The canonical-slug redirect for non-canonical slugs still works from route params alone.
- **Generic CBT routes unchanged:** non-NTPC `[examSlug]` CBT pages do not pass `alternateTestSlug` and keep their previous behaviour exactly.

## 16 December 2026 - Wave 0c paper API (Workers Free)

- **Paper API serves the KV string verbatim on a cache hit:** `GET /api/mocks/[slug]/paper` no longer parses and re-stringifies the ~68 KB payload per request. It wraps the stored KV string in the same `{ok:true,data}` envelope and hashes the raw string for the ETag, which is byte-identical to the previous object-path ETag. Response shape, cache headers, 304 handling, and error responses are unchanged.
- **Integrity guard:** the raw path requires the requested test slug to appear verbatim in the stored JSON. KV entries are only written by `refreshPublicPaper` (keyed by the loaded paper's own slug), so a mismatch indicates corruption and falls back to the validated database path.

## 16 December 2026 - Wave 0b chapters (Workers Free)

- **Chapter drill pages are prerendered (946 pages):** both NTPC chapter routes now emit `generateStaticParams` from `getChapterDirectories('rrb-ntpc')` and are served through cache interception instead of a 42.5 ms render. Content is frozen at build time, like the earlier Wave 0 changes.
- **Build-host constraint:** generating the full 1,155 pages OOMs/aborts on the 8 GB build host at the default static-generation concurrency of 2. This host must build with `NEXT_BUILD_CONCURRENCY=1`; the committed default remains 2 for larger builders.

## 16 December 2026 - Visual verification fixes (V-01..V-07)

- **Hindi direct-launch race fixed (`CbtPageClient`):** the `?start=1` effect now waits for a pending alternate-language payload switch instead of launching the default-language store that the switch immediately replaces. Hindi hub/paper buttons now open the runner directly, as before prerendering.
- **Catalog badge/empty-state copy:** `/mock-tests/` no longer labels live NTPC hubs "Coming Soon" (badge now reflects published shifts/drills in both views). Empty hub sections hide the zero count and link to live NTPC papers.
- **Result fallback naming:** bare NTPC shift base slugs (`cbt-1-…`) resolve to "RRB NTPC" instead of the SSC GD default, and common slug acronyms are title-cased correctly.
- **Chapter chooser enrichment (no mockup):** breadcrumb, one-line drill description, and related-chapter links sourced from the chapter directory (the exam catalog query intentionally excludes chapter drills). Logged here per the no-mockup rule.
- **About/Terms sections:** added factual sections following the existing Privacy page pattern; the single-paragraph intros (also used as meta descriptions) are unchanged.
- **Runner question focus:** the question heading (focused programmatically for screen readers on question change) no longer draws a focus ring; keyboard focus styles on interactive controls are unchanged.

## 16 December 2026 - Student portal Phase 1: shell, Dashboard, My tests

- **Image-only mockup (no `design/` HTML):** the signed-in shell is ported from `OpenMockTest.com UI Showcase Board.png` panel 1, an owner-supplied image outside `design/`. There is no mock HTML and no parity/visual fixture for it, so `npm run parity` and `npm run visual` do not cover the dashboard; review used Playwright screenshots at 1440x900 and 390x844 (plus 360px Hindi) in light and dark, with overflow and page-error checks.
- **Mock-only items removed:** the notification bell, the "14 Tests Completed" tile (the server has no in-progress attempts), sample figures (20, 72.5%, 1,246), the "Recommended for You" card, the "Exam Preparation" pill and train photo, and the sample student name and date. The hero card shows the real target exam and published-paper coverage; the welcome date is today in IST.
- **Sidebar grouping:** Preparation (Dashboard, My tests, Bookmarks, Progress), Account (My exams, Settings, Log out) and Explore (Mock tests, PYQs, Daily quiz, Typing test, Revision notebook). Reports and Profile entries are deferred to Phase 3 because no routes exist yet. Below `lg` the rail becomes a horizontally scrollable pill row with a compact icon log-out button that stays visible. The active item uses solid brand blue with white text as in the reference.
- **Tiles:** Tests attempted, Best accuracy, Questions practised, Day streak. "Tests Completed" is replaced by the existing Questions practised metric; the order keeps the mockup's relative order of tiles that have real data.
- **Subject-wise accuracy** is computed from `chapter_summary_json` per section code, ordered A/B/C with labels from `exam_sections` in English or Hindi; the mockup's four fixed subjects are not used.
- **Performance chart** is HTML/CSS bars (no SVG `<title>`) with a 0-100% axis and gridlines; ranges are last 7, last 14, and all (newest 20 loaded attempts).
- **Recent tests / My tests table** shows title, date (IST), score with total marks, accuracy pill and the change from the previous attempt; the mockup's checkbox column and percent-only pill are not reproduced. Below `md` it renders as stacked cards.
- **Right rail:** Continue preparation (latest attempt with View result / Retake test), Quick practice (real tool routes), This week (last 7 days) and Focus area (lowest subject accuracy linking to bookmarks). Weekly-goal editing and a resume-in-progress CTA are omitted because the server stores completed attempts only.
- **Avatar** shows initials; there is no profile photo storage.
- **New route:** `/dashboard/tests/` added as `ROUTES.dashboardTests`; it inherits the dashboard layout's `noindex` metadata.

## 16 December 2026 - Student portal Phase 2: Progress & Analytics and Bookmarks

- **Image-only mockups (no `design/` HTML):** panels 5 (Bookmarks) and 6 (Progress & Analytics) of the owner's `OpenMockTest.com UI Showcase Board.png` are images outside `design/`, with no parity or visual fixture. Review used Playwright screenshots in `qa-audit/evidence/dashboard-phase2/` at 1440x900 and 390x844 in light and dark plus 360x800 in Hindi.
- **Rail reconciled with the board:** the Phase 1 group labels (Preparation / Account / Explore) and extra links (My exams, Mock tests, Daily quiz, Typing test, Revision notebook) are removed. The desktop rail now lists Home, Dashboard, My Tests, Bookmarks, PYQs, Reports, Settings and Log out; below `lg` the pill row lists Dashboard, My Tests, Bookmarks, Reports, Settings plus the compact sign-out icon. Reports points at `/dashboard/progress/`. Profile is deferred to Phase 3 because no route exists yet. `/dashboard/weak-chapters/` now redirects to `/dashboard/progress/?tab=subject-wise`; the `ROUTES.weakChapters` constant is kept for redirects and links.
- **Real data only:** subject and chapter names come from the published catalog (`exam_sections` / question chapters), not the mockup's sample subjects. Bookmarks load only published question content and link to existing paper slugs; mock-only sample counts, student details and "Exam Preparation" decoration are omitted.
- **Bookmarks table:** page size is 5 (the image implies a fixed page, with no explicit size). "From Test" shows the full paper title (the mockup shows `RRB NTPC 2026` style short names); rows whose paper is not published fall back to an em dash. Added a bulk "Remove selected" toolbar with confirmation, which is not shown in the mockup, to keep the existing multi-select API usable; the table becomes stacked cards below `md` and filters wrap at 360 px. Saving a note and removing a bookmark still go through `/api/bookmarks`; the dialog now relies on `onCancel` and drops the native `onClose` prop because closing during the StrictMode effect cleanup unmounted the dialog immediately in dev.
- **Progress Overview:** donut shares are proportional to subject accuracy (not attempt counts) using the fixed palette `#2563eb, #8b5cf6, #16a34a, #60a5fa, #f59e0b`; the line chart y-axis is fixed 0-100%. "Improvement" compares the newest up-to-5 attempts against the earliest up-to-5 non-overlapping attempts. "Preparation Progress" reuses target-exam published paper coverage from dashboard metrics.
- **Time Analysis has no mockup view:** the layout is derived from available attempt data. Per-question timings come from `responses_json.t` where recorded; date labels use IST (`Asia/Kolkata`); pace shares render as `role="progressbar"` progress rows. Subject-wise and Test History reuse the existing table/card patterns with responsive stacking. There are no extra nav tabs beyond the mockup's four.
- **Unit spacing and responsive tables:** tables stack into cards below `md`; checkbox and View controls keep 44 px targets; the mobile pill row scrolls horizontally without widening the page.

## 16 December 2026 - Student portal Phase 3: Profile & Settings

- **Image-only mockup (no `design/` HTML):** panel 8 of the owner's `OpenMockTest.com UI Showcase Board.png` has no parity or visual fixture; review used Playwright screenshots in `qa-audit/evidence/dashboard-phase3/` at 1440x900 and 390x844 in light and dark plus 360x800 in Hindi.
- **Two routes, one shell:** `/dashboard/profile/` (`ROUTES.dashboardProfile`) defaults to the Profile tab with Profile highlighted in the rail; `/dashboard/settings/` stays as a second entry defaulting to Exam Preferences with Settings highlighted. Both accept `?tab=profile|exam-preferences|notifications|appearance`; tab links stay on the current base route, and invalid tabs fall back to that route's default. Both remain `noindex` and login-protected.
- **Rail:** `Profile` (`UserRound`) is added between `Reports` and `Settings` on the desktop rail and the mobile pill row, matching the board.
- **Real data only:** Member Since comes from `profiles.created_at` in `Asia/Kolkata`; Tests Attempted is an exact `head` count of the user's `test_attempts`; the role label derives from `profiles.role` (`Student`/`Admin`) rather than hard-coded copy; the email is the authenticated user's Google email.
- **Mobile Number omitted:** no schema column or API field exists, and adding one would need a migration and verification flow. **Email Address is read-only** with a helper note, and **Preferred Language** saves through the existing `PATCH /api/profile/` payload (`{ display_name, preferred_lang }`) and updates the dashboard UI language immediately.
- **Account card:** retains the existing delete-account action (not shown in panel 8) with its confirmation and `DELETE /api/profile/ { confirm: true }`; its own status message is separate from the profile save status.
- **Notifications is informational:** no email/SMS/push system or preference storage exists, so the mockup's toggles are not rendered.
- **Appearance is per-device:** theme stays in `localStorage['omt:theme']` / `html[data-theme]`; the System/Light/Dark radiogroup uses the shared `src/lib/theme.ts` helpers, stays in sync with the header `ThemeSwitch`, and links to the Profile tab for language. No server-stored appearance preference.
- **Exam CTAs:** "Choose exam" / "Change exam" in Overview and Progress Overview link to `/dashboard/profile/?tab=exam-preferences`.

## 16 December 2026 - Student portal Phase 4: PYQ listing reskin (panel 7)

- **Image-only mockup (no `design/` HTML):** panel 7 of `OpenMockTest.com UI Showcase Board.png` has no parity or visual fixture. Review used Playwright screenshots in `qa-audit/evidence/dashboard-phase4/` at 1440x900 and 390x844 in light and dark plus 360x800 in Hindi, with overflow and page-error checks.
- **Public chrome kept, not the dashboard rail:** the PYQ listing is public and indexable and works without login, so `/rrb-ntpc-graduate/pyq/` and `/rrb-ntpc-undergraduate/pyq/` keep `GraduatePageChrome` (header, footer, breadcrumb, back-to-hub) instead of the signed-in `DashboardSidebar`. The panel's content, table and pagination are ported inside that shell.
- **`Subject` filter replaced by a real `Shift` filter:** published papers have no subject dimension (each shift covers the full CBT), so the mockup's "All Subjects" select became `All Shifts / Shift 1 / Shift 2 / Shift 3`. The `Exam` select switches track by navigating to the other track's `/pyq/` route. `Year` is derived from the published dates.
- **Status filter, search and Reset Filters retained:** these existed on the previous listing and are not in panel 7. They stay so guest progress and long listings remain usable; the search matches date, month, year, shift and language tokens. Every filter/search change resets to page 1.
- **Per-row EN/HI toggle kept:** the mockup has one outlined `Attempt` button. The listing keeps the compact `English | हिन्दी` segmented control beside `Attempt`/`Resume` so the guest-first direct launch (`?lang=en|hi&start=1`) and the per-language result link stay reachable. Completed rows show a score pill linking to `/result/<test>/`; in-progress rows show an `In Progress` pill and a `Resume` label.
- **Table shape:** columns are `Exam / Year`, `Date`, `Shift`, `Questions`, `Action`. The row label is `RRB NTPC Graduate – PYQ ({year})` (`RRB NTPC Undergraduate – PYQ ({year})` on the other track) and wraps on narrow screens. Dates use the new short form `16 Mar 2026` / `16 मार्च 2026`; the hub and detail pages keep the full-month `16 March 2026`. Below 900 px each row stacks into a card with `data-label` captions.
- **Pagination:** 6 rows per page, numbered buttons with ellipsis for long ranges, active page solid blue with `aria-current="page"`. The previous chevron is hidden on page 1 (the mockup shows `1 2 3 4 5 >`), appears from page 2, and the next chevron is disabled on the last page. The footer reads `Showing {start}–{end} of {total} PYQs`. The mockup's fixed sample range `Showing 1–6 of 28 PYQs` is replaced by live counts (24 Graduate, 57 Undergraduate).
- **Mock listing out of scope:** `mode === 'mock-test'` keeps the previous card layout and selectors (`article.grad-paper-row`, stage tabs, `aria-label="Filter papers"`); panel 7 only covers PYQs. Hub rows and `PaperActionRow` are unchanged.
- **Empty state:** a no-match search/filter shows `No PYQ papers match these filters.` with a Reset Filters action, which the mockup does not show.

## 16 December 2026 - Student portal Phase 5: Result / Performance Report detail (panel 4)

- **Image-only mockup (no `design/` HTML):** panel 4 of `OpenMockTest.com UI Showcase Board.png` has no parity or visual fixture. Review used Playwright screenshots in `qa-audit/evidence/dashboard-phase5/` at 1440×900, 390×844 and 360×800 in light and dark, EN and HI (plus cross-language attempts), with overflow, print-media and page-error checks.
- **Owner-approved approach B:** the report is a signed-in portal route `/dashboard/reports/[attemptId]/` reusing the dashboard shell with Reports active. Public `/result/[testSlug]/`, its components, parity/visual fixtures and guest flows are unchanged; Dashboard and My Tests attempt result links now open the portal report.
- **Rank KPI replaced by real data:** the mockup's `Rank` (`1,246 / 5,280`) has no backing data. The third card shows real `percentile` when the published test's score histogram has at least 30 attempts, otherwise `Time Taken`; no fake rank ships. Positive band copy comes from `scoreBand` (`Good Performance` / `Steady Performance` / `Keep Practising`).
- **Accuracy definition:** KPI accuracy uses the product definition (right / attempted, one decimal) rather than the mockup's right / total arithmetic; zero attempts show `—`. Per-subject `Correct / Total` counts use graded solution counts; subject labels come from the published exam sections (A/B/C in `sortOrder`), with `partLabel` fallback when a section is missing from `exam_sections`.
- **`Download Result (PDF)`** opens the browser print / Save-as-PDF dialog and prints the active tab; there is no server-side PDF generator. Printing hides header/footer, rail, tab bar, actions, review filters and toast; only the active tab renders.
- **Solutions tab is compact:** correct option + optional short-video link + explanation per question, distinct from `Question Review` (full cards, options, solution collapsible, bookmarks and report actions). It is not a copy of the public result's full solutions view.
- **Title and test type from real data:** the mockup's `RRB NTPC Graduate – Mock Test 05` is replaced by the real localized test title (exam-name prefixed when the title does not start with it); `Test Type` comes from the real `kind` (`Mock Test`, `Subject Test`, `Previous Year Paper`, `PYQ Subject Paper`, `Chapter Practice`). Timestamps render explicit IST (`16 Mar 2026, 10:24 am IST`, localized date in Hindi) vs the mockup's `10.24 AM`.
- **Portal-only omissions:** ads, social/community loop, UTM inspector, guest sync banner, Part D switch and PNG scorecard remain on `/result/` and are absent from the portal report.
- **Layout:** existing `ChapterTable` and `ResultDiagnostics` sit below the summary tables inside `Result & Analysis` (below the action row), so printing the report includes them. Unknown, invalid, unpublished or other-user attempts render the standard 404; the dashboard loading boundary streams it with HTTP 200 and client-visible 404 content.
- **Print grid fix:** the dashboard shell grid adds `print:block` so the hidden sidebar column does not squeeze the report into 16rem when printing at desktop widths.

## 17 December 2026 - SSC CGL Tier 1 2025 dataset import, hub UI and cache invalidation

- **New exam data:** `ssc-cgl` is imported from `data/SSC-CGL-Tier1-2025-OpenMockTest-Enriched-v9-FINAL/` as 92 `pyq_shift` tests (46 EN/HI shift pairs) and 9,092 single-language question rows. This follows the existing NTPC model of separate `-en` / `-hi` tests with language-specific rows; no bilingual question rows were added. 39 missing chapters were inserted from `src/lib/ssc-cgl-chapters.ts`; existing chapter rows (including their `name_hi`) are left untouched.
- **Source anomalies kept, not hidden:** seven shifts are incomplete in the source and keep their actual question counts (96, 88, 75, 99, 96, 98, 94) with varying section counts; non-contiguous source `question_no` values are renumbered sequentially for display positions. Source `title_hi` contained English text, so the adapter generates localized Hindi titles (e.g. `एसएससी सीजीएल टियर 1 (12 सितंबर 2025, शिफ्ट 1) - हिंदी`). `part_d_variant` is stored null because the app's Part D filter would otherwise drop questions; difficulty maps easy/medium/hard to 1/2/3/null.
- **Diagrams:** the 12 SSC CGL PNGs are served from `public/images/ssc-cgl-*/` via Worker `ASSETS` (same temporary setup as NTPC while R2 billing is disabled); question URLs use `NEXT_PUBLIC_R2_PUBLIC_BASE_URL`.
- **Explorer (PYQ listing):** grouped shift mode now parses `ssc-cgl-YYYY-MM-DD-shift-N-(en|hi)` slugs in addition to the NTPC track slugs, so SSC CGL renders 46 shift cards / 92 papers (12 per page) with exam-aware copy, no NTPC level tabs/labels, and direct EN/HI blueprint links. The listing stays public chrome, not the dashboard rail.
- **Hub/mock views:** `CatalogPages` hides empty sections on hub, PYQ and mock views when live PYQ rows exist. For an exam with live PYQs but no full mocks (SSC CGL), `/ssc-cgl/mock-test/` shows "Full mocks for this exam are being prepared. Practice Live SSC CGL PYQs ->" linking `/ssc-cgl/pyq/` instead of the old "Coming Soon / Practice Live RRB NTPC Papers" placeholder. Generic `/[examSlug]/` hub and `/[examSlug]/pyq/` pages remain ISR (`s-maxage=3600`), and `/[examSlug]/pyq/[paperSlug]/` stays dynamic + `noindex` (unchanged Wave 0b scope: only NTPC-specific routes are static-asset intercepted).
- **Cache invalidation:** `src/lib/cache-keys.ts` centralizes `catalogKvKeysToInvalidate` (practice v1-v3, exam-counts v1-v3, catalog v1-v3:<slug>, chapters v1-v2:<slug>, plus shared `rrb-ntpc` base slug). `invalidateCatalogKvCaches` uses it. Existing Workers built before this change only cleared v1/v2 keys, so one authenticated `POST /api/admin/revalidate/` after deploy is required to clear stale v3 catalog entries.
- **No new migration, no new dependencies, no answer-key exposure:** public paper API serves `PublicQuestion` only; 92/92 SSC CGL paper APIs verified KV-served with zero `correct_index`/`explanation` leaks.

## 17 December 2026 - Dedicated SSC CGL hub (`/ssc-cgl/`)

- **Dedicated route instead of generic `CatalogPages` hub:** `/ssc-cgl/` now uses `src/app/ssc-cgl/page.tsx` (`SscCglHubPageView`) modelled on the NTPC hub layout because the generic `ExamPage` hub showed NTPC-style level tabs and chapter links that return 0 drills for SSC CGL. `/ssc-cgl/pyq/`, `/ssc-cgl/mock-test/` and `/ssc-cgl/pyq/<paper>/` remain on the generic `[examSlug]` routes.
- **No mock-test cards / no chapter links:** SSC CGL has 0 full mocks and 0 published chapter drills. The mock column shows an honest "being prepared" box linking to `/ssc-cgl/pyq/` and `/ssc-cgl/mock-test/`; syllabus chapters are non-link rows with a topic badge so no dead `/ssc-cgl/chapter/*` links appear.
- **Shared chrome:** `GraduatePageChrome` gains optional `hubHref` and `activeNavHref` (defaults unchanged for NTPC); SSC CGL passes `/ssc-cgl/` for both so the sign-in `next` and active nav point at the SSC CGL hub. Shared header/footer still list all exam hubs.
- **Mobile touch targets:** shared `.grad-anchor-link` gains a `max-width: 639px` min-height of 2.75rem, and SSC CGL reset/strategy links add `max-sm:min-h-[44px]`, matching the 44 px requirement; the NTPC hub benefits from the anchor-link rule.
- **No new fixtures/parity:** the SSC CGL hub has no `design/` mockup or parity/visual fixture; verification used unit/SSR tests and untracked Playwright screenshots in `qa-audit/evidence/ssc-hub-redesign/`.
- **Static ISR consequence:** `/ssc-cgl/` is prerendered with `revalidate = 3600` like other hubs; under Wave 0a static-assets interception catalog changes appear after the next deploy/revalidation (same trade-off already logged for other prerendered routes).


## 18 December 2026 - Header brand tagline update

- **Header brand tagline (`src/lib/i18n.ts`, `HomeHeader.tsx`, `HubShell.tsx`, `error.tsx`, `not-found.tsx`, `chapter-pages.tsx`):** Updated the shared `"100% Free • Zero OTP"` header tagline under `OpenMockTest.com` (`BRAND_TAGLINE` / `hubCopy.text100FreeZeroOtp`) to `"Fast. Free. Real Exam Practice."` per owner request. `design/home.html` has no header tagline (`BrandLockup` tagline was added in the shared header consolidation) and `design/exam-hub.html` keeps `"100% Free • Zero OTP"` in the read-only mockup; `ResultHeader` (`brandTag`) and `CbtBlueprintLanding` (`Zero-OTP Free CBT`) were not requested to change and keep their existing strings.

## 18 December 2026 - Homepage Daily Quiz card removed & full-width Typing Speed Test workbench

- **`PracticeTools.tsx` & `HomeHeader.tsx`:** Removed `<DailyQuiz />` (`#daily-quiz`) from the homepage practice section and updated the section heading/subtitle (`Check Your Exam Typing Speed`) to remove the "3 rapid-fire questions" reference at the owner's request. Desktop and mobile `Daily Challenge` links in `HomeHeader.tsx` now point to `/daily-quiz/` (`ROUTES.dailyQuiz`) instead of `#daily-quiz`; the standalone `/daily-quiz/` page and `/api/daily-quiz/*` routes remain live.
- **`TypingWidget.tsx` & `src/app/typing-tool/page.tsx`:** Redesigned `#typing` from a half-width card into a full-width 12-column workbench (`lg:grid-cols-12`: 8-column passage & input workspace with click-to-focus passage and character counter, plus 4-column live 2x2 KPIs, SSC CGL/CHSL 35 WPM and RRB NTPC 30 WPM live benchmark meters, and keystroke breakdown `<dl>`). Switched inner card borders from `border-slate-200/80` to `border-slate-200` so `theme.css` dark mode styles every inner border consistently, and widened `/typing-tool/` from `max-w-2xl` to `max-w-7xl`.
- **Verification & parity impact (`design/parity-map.json`, `tests/support/home-fixture.ts`, `tests/e2e/practice.spec.ts`, `tests/e2e/qa-fixes.spec.ts`):** `design/home.html` remains unchanged; `design/parity-map.json` ignores the removed `#daily-quiz` card IDs/texts/hrefs and replaced section heading, and E2E/fixture assertions check `#daily-quiz` absence on `/` while keeping `/daily-quiz/` tested directly. `home (practice)` height and layout intentionally diverge from the two-column mockup (`tests/visual/visual.spec.ts` threshold remains 2%).

## SSC CGL PYQ listing and paper routes

- No dedicated mockup exists for these SSC CGL pages. The listing and paper detail reuse the dedicated SSC CGL hub's shift rows, the existing NTPC page tokens, and shared header and footer components. The footer links to SSC hubs on these pages. Paper topics display as labels because SSC CGL chapter pages are unavailable.
- Each shift has one indexable `/ssc-cgl/pyq/[slug]/` page with an answer-free public preview. Its English and Hindi links open the existing guest CBT at `/ssc-cgl/pyq/[slug]/attempt/`, which carries `noindex, nofollow`. Legacy language-suffixed links redirect and preserve the selected language for direct attempts.
- Desktop and mobile captures are in `design/diffs/ssc-cgl-pyq/`. The existing mockup visual run produced the previously documented home hero, exam explorer, and typing workbench height differences, plus the CBT runner's 3.05% desktop difference and three mobile runner height differences.

## Approved homepage and CBT visual references

- The approved homepage hero, exam explorer, and typing workbench at 1440 × 900 and 390 × 844 now use fixed Chromium screenshots in `design/visual-references/`. The CBT runner uses the desktop viewport and the mobile toolbar, section tabs, and expanded palette captures. The existing fixture, dimensions, image masks, and 2% per-image limit apply to every capture.
- The original HTML mockups still drive structural parity and the visual checks for the other bands. The visual harness also saves fresh original mockup and app captures in `design/diffs/` for inspection.

## QA audit follow-up

- Added a focus-only, bilingual skip link in the shared layout. Header search labels, result chapter search, quiz progress dots, and paper pattern tables now expose the relevant names and roles. The active CBT confirmation dialog wraps keyboard focus between its actions.
- The result ranking cards wrap chapter names at 375 px and below so they fit beside the score or practice action. The graduate catalog card describes CBT 1 practice papers, matching the published inventory. The original mockup files and visual references are unchanged. The production visual suite measured a maximum 1.34% difference.

## NTPC practice edition provenance

- NTPC shift detail and blueprint pages identify the mixed practice edition. For records with an adapted, reconstructed, or original practice source, the preview, timed question and result review show a localized label beside the item. The chapter drill card uses the same practice edition terminology.
- The public object includes a bounded label category and excludes the underlying source string, answer key and explanation. Older paper payloads can omit the category. The paper cache must be refreshed with the updated data during a later rollout.

## Local SEO and practice guidance

- Shortened metadata on the homepage, NTPC and SSC CGL paper pages, and the legal pages. Added page and breadcrumb structured data to the eight audited routes. The standalone quiz, typing, and About pages have no original mockup and use existing page styles for their new guidance.
- The social-preview PNG retains the same URL and 1200 × 630 dimensions, at 76,595 bytes.

## Contrast, headings, target sizes, and contact stability

- Strengthened the measured badge, CTA, and result text colors on their existing backgrounds. Corrected standalone tool and footer heading levels. Footer list links and graduate breadcrumbs have a 24 px minimum target.
- The Contact page has no original mockup. It renders the whole report form on first paint, including when JavaScript is disabled. A client-only query observer applies URL prefills without replacing the form with a loading card.

## Step 18 · Paper versions

- Dashboard historical score view · no mockup. Uses existing site-card and navy typography with English/Hindi copy. A score without an original version cannot support a verified question review.
- Existing CBT and result layouts are unchanged. Launch checks the current release, resume retrieves the original version, and failures reuse the existing unavailable card.

## Step 19 · Admin catalog

- No mockup. The editor uses the existing admin navigation, site-card, bilingual labels, navy text and review buttons. Record list and form stack on narrow screens. Published identifiers and subject associations are read-only to protect shared links. Existing CBT, result and homepage layouts stay unchanged.
- The release runner adds a nonvisual catalog-build metadata marker to verify deployment. Local screenshots are in design/diffs/admin/catalog-1440.png and catalog-390.png.

## Step 20 · Question Bank

- No mockup. The bilingual admin section uses the existing site-card, navigation and review buttons. It adds paged search, a two-language editor, saved and live previews, review history and JSON validation. Columns stack on mobile. Screenshots saved as design/diffs/admin/bank-1440.png and bank-390.png.
- Public paper, result and homepage markup is unchanged.

## Step 42 · RRB Group D data-driven General Science subject

- Added the bilingual General Science subject label for Group D Section A and namespaced its science chapter slugs to avoid collisions with shared General Knowledge chapters. The existing CBT section row and its Tailwind classes remain unchanged; this dataset step adds no page structure, element IDs or visual mockup edits. Existing parity and visual checks pass with the established exam-hub skip.
- The archive's outer image-count summary did not match its actual files. The import used the individual image references, verified all 2,968 referenced WebP files and their destination hashes, then verified all 2,968 live Worker image URLs.
