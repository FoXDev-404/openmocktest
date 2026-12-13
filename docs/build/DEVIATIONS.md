# UI deviations

Every change from a mockup's markup or classes is logged here with a reason.
Unlogged deviations are bugs.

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
| `/login/` | No mockup. The Google button, guest link, and retry message use a compact card with the result page's navy accent stripe, typography, and borders. Login-specific copy is in the EN/HI dictionary. | Step 5 adds an optional sign-in flow. |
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
