# Feature Parity & UI Fidelity Spec

> [!IMPORTANT]
> **Historical 4-mockup spec vs current app (19 December 2026):** The checklist below records the original four-mockup port (`design/*.html`). Since then, the app expanded to **17** `EXAM_HUBS` (splitting `rrb-ntpc` into Graduate and Undergraduate), **dedicated hubs + prerendered PYQ listing/detail/attempt routes** for `/rrb-ntpc-graduate/*`, `/rrb-ntpc-undergraduate/*`, `/ssc-cgl/*`, and `/ssc-gd/*`, the `/revision/` notebook, Student Portal Phases 1–5 (`/dashboard/{tests,progress,profile,reports/[attemptId]}/`), `/auth/callback/`, and `/instagram/`. Retired mockup items include Home `#daily-quiz` (standalone `/daily-quiz/` remains) and the legacy `Ntpc.tsx` hub (`design/parity-map.json` keeps `exam-hub` at `built: false`; `/rrb-ntpc/` and `/previous-year-question-papers/` 308-redirect to `/rrb-ntpc-graduate/*`). Always treat **`src/config/routes.ts`**, **`src/config/exams.ts`**, and **`docs/build/DEVIATIONS.md`** as authoritative for live routes and intentional deviations.

Source of truth for "same UI, all features". Derived from the four mockups in `design/`. Every item below must exist in the app unless it is listed under **Mock-only (do not ship)**.

## 0. Mockup files (copy into the repo, read-only)

| Repo path | Original upload | Becomes |
|---|---|---|
| `design/home.html` | `openmocktest_com_free_government_exam_mock_tests.html` | `/` |
| `design/exam-hub.html` | `rrb_ntpc_graduate_2026_exam_hub_openmocktest_com.html` (navy/saffron theme) | `/[examSlug]/` |
| `design/attempt-cbt.html` | `rrb_ntpc_graduate_2026_cbt_1_mock_test_01_openmocktest_com.html` (navy/saffron theme) | CBT route (blueprint + overlay runner) |
| `design/result.html` | `ssc_gd_full_practice_set_1_result_…_openmocktest_com.html` | `/result/[testSlug]/` |

The two result files you uploaded are byte-identical. Keep one. `design/` is never edited and never imported by app code. It is only read by the agent and by the parity tests.

## 1. Route map (reconciled)

The mockups disagree with each other in places. These are the decisions; they live in `src/config/routes.ts` and nowhere else. Trailing slashes everywhere (`trailingSlash: true`).

| Route | Page | Note |
|---|---|---|
| `/` | Home | |
| `/mock-tests/`, `/previous-year-question-papers/` | Global listings (all exams) | In every header nav; no mockup, see section 7 |
| `/daily-quiz/`, `/typing-tool/` | Standalone tool pages | No mockup; the home widgets are the design |
| `/login/` | Sign in | No mockup |
| `/[examSlug]/` | Exam hub | `design/exam-hub.html` |
| `/[examSlug]/mock-test/` | Full + subject-wise mock list | Has a `#subject-wise` anchor section |
| `/[examSlug]/previous-year-question-papers/` | Shift PYQs + subject PYQs | Has a `#subject-wise` anchor section |
| `/[examSlug]/mock-test/[setSlug]/` | **The CBT page** (instructions → runner), `noindex` | Hub links go straight here, e.g. `/ssc-gd/mock-test/full-practice-set-1/` |
| `/[examSlug]/previous-year-question-papers/[paperSlug]/` | CBT page for a PYQ, `noindex` | e.g. `2026-feb-14-shift-1` |
| `/[examSlug]/previous-year-question-papers/chapter/[chapterSlug]/` | Chapter PYQ drill | Linked from the result page's weakest-chapter banner |
| `/result/[testSlug]/` | Result | `testSlug` = `ssc-gd-full-practice-set-1` (the result mockup's canonical) |
| `/about/`, `/contact/`, `/privacy-policy/`, `/terms/`, `/disclaimer/` | Legal | |
| `/telegram/`, `/youtube/`, `/whatsapp/`, `/facebook/` | 302 to the social URLs with UTM | Home footer uses them |

Conflicts resolved:
- **Typing:** header nav in hub and result says `/typing-tool/`, home footer says `/typing-test/`. Canonical = `/typing-tool/`; `/typing-test/` redirects (301).
- **About:** home says `/about-us/`, hub and result say `/about/`. Canonical = `/about/`; `/about-us/` redirects.
- **Test URL:** hub uses `/ssc-gd/mock-test/full-practice-set-1/`; result's UTM links use `/ssc-gd/full-practice-set-1/`. Canonical = the hub form. The UTM links use it.
- **The old `/attempt/[testSlug]` namespace is dropped.** The CBT page lives at the set URL, as the hub links it. `noindex` comes from page metadata (do not `Disallow` it in robots.txt, or the noindex can't be read).
- DB mapping: `mock_tests.slug` = `ssc-gd-full-practice-set-1`. Path = `/{exam}/mock-test/{slug minus "ssc-gd-"}/`. PYQ tests use `previous-year-question-papers` instead of `mock-test`. One helper, `testPath(test)`, builds it.
- **The 16 exam hubs differ between mockups.** Home lists: `ssc-gd, ssc-cgl, ssc-chsl, ssc-mts, rrb-ntpc, rrb-group-d, up-police, ibps-po` (featured) + `ssc-cpo, ssc-je, rrb-alp, bihar-police, upsssc-pet, delhi-police, sbi-clerk, rajasthan-cet`. *(Current app: **17** hubs in `src/config/exams.ts` — `rrb-ntpc` is split into `rrb-ntpc-graduate` and `rrb-ntpc-undergraduate`.)* The result footer lists a different 16 (`ssc-steno`, `up-police-constable`, `up-police-si`, `bssc-inter-level` instead of `ssc-je`, `up-police`, `delhi-police`, `rajasthan-cet`), and the hub footer links yet another set. **Default: use the home list** in `src/config/exams.ts`, and render every footer from that one config. Changing the list is then a one-file edit.

## 2. Design tokens (copy from the mockups, don't invent)

- **Tailwind version: 3.4.** The mockups load `cdn.tailwindcss.com` (v3). Tailwind v4 changes default border colour, ring width, shadow and radius scales, which would visibly change the UI. Do not use v4.
- Copy every `<style>` block and any `tailwind.config` from each mockup into `globals.css` / `tailwind.config.ts` verbatim (mesh gradients, micro-animations, scrollbar CSS, `no-print`, `print-break-avoid`, the AdSense `unfilled` rule).
- **Result page:** navy `#0F2544`, blue `#1D4ED8`, amber `#F59E0B`, emerald `#10B981`, `#16335B`, page bg `#F8FAFC`, Facebook `#1877F2`, Telegram `#229ED9`, rose `#E11D48`. Fonts: Inter + Noto Sans Devanagari.
- **Home:** dark slate `#0F172A`, `#0B1120`, `#1E293B`, blue `#2563EB`, emerald `#10B981`. Fonts: Plus Jakarta Sans (headings), Inter, JetBrains Mono (typing/timer).
- **Hub and attempt:** dark-navy (`#071226`, `#09182E`, `#0A192F`, `#0F2544`, `#16345E`) + saffron/amber (`#F59E0B`, `#D97706`) with Plus Jakarta Sans (headings), Inter, and JetBrains Mono. Keep Tailwind class strings **exactly** as written in the mockup.

## 3. HOME (`design/home.html`)

- [x] `<head>`: title, meta description, canonical, Open Graph + Twitter cards, `WebSite` JSON-LD with `SearchAction` (support `/?q=` to prefill the search), `FAQPage` JSON-LD that matches the visible FAQ.
- [x] Sticky glassmorphic navbar: logo; desktop links (Exams, Daily Quiz, Typing, Community, FAQ); Ctrl+K trigger button; primary CTA; mobile quick-search icon + hamburger (open/close icon swap) + mobile drawer.
- [x] Dark split hero: dot-grid layer, pulsing emerald badge, headline, subheadline, live search input + Go button (synced with the explorer search), popular shortcut chips, trust-stats row.
- [x] Hero CBT mini-preview card: soft glow, micro label, CBT header with live score (`+2.00 / −0.25` maths) and timer, 3 subject tabs (Quant / Reasoning / GK) showing answered/correct state, question, clickable A–D options, instant 1-line shortcut explanation, "n / 3 attempted", Reset + Next buttons.
- [ ] Live weekly-mock strip: countdown D/H/M/S to **next Sunday 21:00 IST**. *(Intentionally replaced with the Featured Practice Paper strip linking to RRB NTPC Graduate CBT-1, 16 March 2026 Shift 1; see `DEVIATIONS.md`.)*
- [x] `#exams` explorer: synced search with clear button, category filter pills (SSC / Railways / Police / Banking) with active styling, 8 featured cards, "More exam hubs" strip (other 8), empty state with "reset filters".
- [x] AdSense slot #1 and #2 (both `ClsSafeAdSlot`).
- [x] Bento grid (4 cards): CBT experience with mini palette + legend, chapter-accuracy heatmap bars, zero-login flow visual, 1-click scorecard PNG preview with score ring.
- [x] `#daily-quiz` widget: progress dots, subject tag, "Q n of 3", options with correct/wrong feedback + explanation, final result view (score, headline, subtext), Reset, **WhatsApp share**, Next.
- [x] `#typing` widget: 30 s timer, live WPM + accuracy, passage rendered per character (correct / wrong / current styling), input box, status message, Restart.
- [x] `#community`: Telegram, YouTube, WhatsApp, Facebook cards (via the `/telegram/` etc. redirects).
- [x] `#faq` accordion (5 questions).
- [x] 4-column dark footer: brand + mission + social icons, SSC & Railway hubs, Police/State/Banking, Tools & Trust. *(Consolidated across pages via `SiteFooter` in `DEVIATIONS.md`.)*
- [x] Ctrl+K / Cmd+K command palette: modal, input, filtered results (matches name, subtitle, category, keywords), arrow-key selection, Enter to open, Esc to close, "no match" state.
- [x] Mesh gradients and micro-animations from the mockup's custom CSS block.

**Mock-only (do not ship):** the "interactive preview navigation toast" (links navigate for real), the hard-coded exam counts like "45+ Mocks" (use real counts from the DB, fall back to hiding the pill when 0).

## 4. EXAM HUB (`design/exam-hub.html`)

- [x] SEO head, `WebPage` + `FAQPage` + `BreadcrumbList` JSON-LD, canonical, `index, follow`.
- [x] Sticky translucent navy header (`#0A192F/95`) with logo, anchor links, `Ctrl K` search modal (`#cmd-modal`), `Start Free CBT` CTA, mobile hamburger + dropdown, and breadcrumb bar.
- [ ] Hero band (`.hero-mesh` + `.hero-dot-grid`): exam alert badge, H1, highlight banner, countdown timer (`#cd-days`, `#cd-hours`, `#cd-mins`, `#cd-secs`), dual CTAs, and interactive 5-question bilingual diagnostic card (`#diag-active` / `#diag-done`). *(Countdown timer `#cd-days..#cd-secs` intentionally replaced with completed 16–27 March 2026 CEN 06/2025 CBT-1 window facts; all other hero elements and the 5-question diagnostic card are shipped, see `DEVIATIONS.md`.)*
- [x] Official Notification Hub tabs (`#notification-hub`: Important Dates, Vacancies/Pay/Medical, What Changed, Eligibility/DOB Checker & Fee Refund).
- [x] 4-Stage Selection Stepper, Exam Pattern tabs (`#ptab-cbt1`, `#ptab-cbt2`, `#ptab-compare`), and interactive 90-minute Time-Allocation Planner (`#pl-ga`, `#pl-re`, `#pl-ma`, `#pl-buf`).
- [x] Free Mock Test & Shift-Wise PYQ Explorer (`#mock-explorer`: filter pills, `#test-search`, `#tests-grid` backed by DB tests; ISR).
- [x] Two `ClsSafeAdSlot` leaderboard bands, interactive Negative Marking & Raw Score Calculator (`#score-calculator`), Chapter-Wise Syllabus Explorer (`#syllabus`), SEO FAQ Accordion (`#faqs`), and 4-column navy footer (`#0A192F`) rendered from `src/config/exams.ts`.

## 5. ATTEMPT / CBT (`design/attempt-cbt.html`)

Stage 1, test blueprint landing view (before launching the CBT overlay):
- [x] `noindex, nofollow` metadata, **no ad slots** (AGENTS.md Rule 7 compliance).
- [x] Sticky navy header (`#09182E/95`) with logo, quick section anchor links (`#blueprint-overview`, `#chapter-breakdown`, `#instructions`, `#faqs`), `[data-launch-cbt]` CTA, and breadcrumb bar (`Home › {Exam} › {Test}`).
- [x] Hero `#blueprint-overview` with `.hero-bg` + `.dot-grid`, status pills, H1 title, summary text, and 6-metric proof grid (Questions, Max Marks, Duration, Marking Scheme, Sections/Blueprint, Bilingual/Level).
- [x] Right Readiness Card (`#hero-attempt-badge`, `#hero-saved-box` showing zero-OTP start or resume/last score, `#hero-lang-toggle` default EN/HI toggle, Part D selector when applicable, `[data-launch-cbt]` primary CTA, `#chapter-breakdown` anchor).
- [x] `#chapter-breakdown` section: section split bar, filter toolbar (section tabs, `#chap-search`, priority chips), desktop table (`#chapter-tbody`, `#chapter-tfoot`), mobile cards (`#chapter-mobile-cards`, `#chapter-mobile-totals`), `#open-json-btn` opening `#json-modal` (`#json-code-box`, `#copy-json-btn`, `#close-json-btn`). Populated from `PaperPayload` sections/topics (zero chapter-answer or `chapterId` leakage).
- [x] `#instructions` panel (marking scheme, duration & free navigation, cutoff/rules) and `#faqs` accordion (`#faq-container`).
- [x] Dark navy footer (`#09182E`) and mobile bottom sticky CTA (`[data-launch-cbt]`).

Stage 2, full-screen live CBT overlay (`#cbt-overlay` -> `#cbt-runner-view`):
- [x] Header (`#09182E`): `TCS-iON CBT` badge, test title, marking subtitle, `#cbt-header-controls` with `#cbt-lang-btn` (`EN / हिंदी`), `#cbt-countdown` (derived from `startedAt + durationSec * 1000 - now`, turns rose at `≤ 120s`, `aria-live` at 10/5/1 min), `#cbt-open-submit` (`Submit Test`), `#cbt-exit-btn` (`✕ Exit`).
- [x] Section tabs (`.cbt-subj-tab`), question metadata bar (`#cbt-q-num`, `#cbt-q-chap`, `#cbt-q-diff`, `#cbt-q-stopwatch`, `+marksCorrect`, `-marksWrong`).
- [x] Scrollable question body (`#cbt-q-subtopic` optional passage, `#cbt-q-text` via `<RichText>`, optional question image, `#cbt-options` radio group with 44px+ buttons).
- [x] Bottom action bar: `#cbt-mark-next` (`Mark for Review & Next`), `#cbt-clear` (`Clear Response`), Previous, `#cbt-save-next` (`Save & Next →`).
- [x] Right sidebar: candidate strip (signed-in name or `Guest Aspirant (Zero-OTP)`), 5-state legend counts (`#leg-ans`, `#leg-notans`, `#leg-notvis`, `#leg-mark`, `#leg-ansmark`), `#cbt-palette` grid, `#cbt-submit-side` button.
- [x] `#submit-confirm-modal` (`#confirm-summary-text`, `#cancel-submit-btn`, `#confirm-submit-btn`) + `#toast` + auto-save to `localStorage` (`omt:attempt:<testSlug>`), saving result to `omt:result:<testSlug>` and guest attempt to `omt:unsynced`, then navigating to `/result/[testSlug]/`.

`#cbt-result-view` (inline scorecard) is **replaced by `/result/[testSlug]/`**.
**Mock-only (do not ship):** AdSense leaderboard banner on CBT routes (Rule 7), the 15-Q/32-chapter hardcoded sample bank, the preview route toast (`[data-preview-link]`), and client-side scoring.

## 6. RESULT (`design/result.html`)

- [x] `noindex`, canonical `/result/{testSlug}/`, print styles (`no-print`, `print-break-avoid`).
- [x] Sticky global nav with **live EN / हिंदी UI toggle** (re-translates the whole page, 114 keys), Sign In (or avatar when signed in), mobile hamburger + drawer.
- [x] Breadcrumb + print utility strip.
- [x] Hero: navy accent stripe, title, "Loaded from saved attempt" pill (`localstorage-pill`), attempt timestamp.
- [x] Hero actions: 1-click branded scorecard PNG download + Customize; dynamic **score-band YouTube strategy CTA**.
- [x] Part D switcher (Hindi / English).
- [x] 5 KPI cards: score ring (% + value + negative-marks note), accuracy (tag, value, sub-text, bar), attempt breakdown (attempted / right / wrong / skipped), time taken (value, avg sec per question, bar), UR cutoff meter (percentile pill, "n marks shy of UR Benchmark (120)", "Target: 120.00 / 160", fill bar with a marker at 75%).
- [x] Social loop: Facebook group score + state thread with **Copy caption**; WhatsApp friend challenge (dynamic `wa.me` link); Telegram formula PDF + daily mocks; YouTube full 80-Q timestamped solution; secondary pills (WhatsApp channel, Instagram reels); collapsible **UTM link inspector**.
- [x] AdSense slot #1.
- [x] Chapter-wise section: CSV + Clean HTML export buttons; Part A–D filter tabs (Part D label follows the chosen variant); status pills (All / Strong / Average / Needs Focus); live search; sortable headers (#, Total, Att., Right, Wrong, Skip, Net Marks, Accuracy) with sort indicators; per-row YouTube timestamp link + practice link; right/wrong/skip bars; GRAND TOTAL / FILTERED TOTAL row; row-count note.
- [x] Top 3 Strongest and Top 3 Weakest lists (weakest rows have a Practice → button).
- [x] **Weakest-chapter diagnostic banner** ("#1 Priority Diagnostic", wrong + skipped counts, PYQ link `/{exam}/previous-year-question-papers/chapter/{chapterSlug}/`, YouTube timestamp link with UTM).
- [x] **Continue Your Streak**: 4-card preview-first grid; card 2 adapts to the weakest subject.
- [x] AdSense slot #2.
- [x] Bilingual question review: filter chips (All / Right / Wrong / Skipped with counts), per-question YouTube Short (45 s) and Facebook doubt pills, bookmark (new, signed-in).
- [x] 4-column SEO silo footer.
- [x] **Customize scorecard modal**: name / state / category inputs, live 1080×1080 canvas preview, download; toast container.
- [x] Stage 3 carry-overs: Re-Attempt Test, More {Exam} Tests →.

**Mock-only (do not ship):** the "3 verified score profiles" switcher (balanced / topper / …), the hard-coded `PROFILES` and chapter scores, `previewUrl` stubs.
**Reuse as-is:** the original 114-key EN/HI dictionary from the mockup was seeded into `src/lib/i18n.ts` *(currently **151** keys each in `en`/`hi`, plus scoped tool/portal namespaces)*. Do not re-translate.

## 7. Pages with no mockup (build in the closest visual language)

`/dashboard/*`, `/login/`, `/mock-tests/`, `/previous-year-question-papers/`, `/[exam]/mock-test/` and `/[exam]/previous-year-question-papers/` list pages, `/[exam]/previous-year-question-papers/chapter/[chapterSlug]/`, `/daily-quiz/`, `/typing-tool/`, legal pages. Reuse the **result page** tokens, nav and footer for dashboard and login, and the **hub** card/row components for list pages. Standalone daily-quiz and typing pages reuse the home widgets' markup. Log each in `DEVIATIONS.md` as "no mockup".

## 8. Data fixtures to extract from the mockups

So tests render the same content as the mockups, extract these into `tests/fixtures/`:
- `home.json`: `HERO_QUESTIONS`, `DAILY_QUESTIONS`, `TYPING_PASSAGE`, `EXAM_HUBS`, FAQ items.
- `attempt.json`: `CHAPTER_BLUEPRINT`, `CBT_QUESTIONS`, and `FAQS` from `design/attempt-cbt.html`.
- `result.json`: `CHAPTERS`, `PROFILES.balanced` (58 right / 10 wrong / 12 skipped → 113.50 net), and the sample question list.
