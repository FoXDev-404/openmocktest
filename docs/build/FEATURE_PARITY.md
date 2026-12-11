# Feature Parity & UI Fidelity Spec

Source of truth for "same UI, all features". Derived from the four mockups in `design/`. Every item below must exist in the app unless it is listed under **Mock-only (do not ship)**.

## 0. Mockup files (copy into the repo, read-only)

| Repo path | Original upload | Becomes |
|---|---|---|
| `design/home.html` | `openmocktest_com_free_government_exam_mock_tests.html` | `/` |
| `design/exam-hub.html` | `gemini-code-1795957442000.html` (SSC GD hub) | `/[examSlug]/` |
| `design/attempt-cbt.html` | `gemini-code-1795957635617.html` | CBT route (instructions + runner) |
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
- **The 16 exam hubs differ between mockups.** Home lists: `ssc-gd, ssc-cgl, ssc-chsl, ssc-mts, rrb-ntpc, rrb-group-d, up-police, ibps-po` (featured) + `ssc-cpo, ssc-je, rrb-alp, bihar-police, upsssc-pet, delhi-police, sbi-clerk, rajasthan-cet`. The result footer lists a different 16 (`ssc-steno`, `up-police-constable`, `up-police-si`, `bssc-inter-level` instead of `ssc-je`, `up-police`, `delhi-police`, `rajasthan-cet`), and the hub footer links yet another set. **Default: use the home list** in `src/config/exams.ts`, and render every footer from that one config. Changing the list is then a one-file edit.

## 2. Design tokens (copy from the mockups, don't invent)

- **Tailwind version: 3.4.** The mockups load `cdn.tailwindcss.com` (v3). Tailwind v4 changes default border colour, ring width, shadow and radius scales, which would visibly change the UI. Do not use v4.
- Copy every `<style>` block and any `tailwind.config` from each mockup into `globals.css` / `tailwind.config.ts` verbatim (mesh gradients, micro-animations, scrollbar CSS, `no-print`, `print-break-avoid`, the AdSense `unfilled` rule).
- **Result page:** navy `#0F2544`, blue `#1D4ED8`, amber `#F59E0B`, emerald `#10B981`, `#16335B`, page bg `#F8FAFC`, Facebook `#1877F2`, Telegram `#229ED9`, rose `#E11D48`. Fonts: Inter + Noto Sans Devanagari.
- **Home:** dark slate `#0F172A`, `#0B1120`, `#1E293B`, blue `#2563EB`, emerald `#10B981`. Fonts: Plus Jakarta Sans (headings), Inter, JetBrains Mono (typing/timer).
- **Hub and attempt:** stock Tailwind palette (blue-700, slate, emerald-600, rose-600, purple-600), no custom fonts. They use the default system sans. Use Inter for them (closest site font) and log it in `DEVIATIONS.md`.
- Keep Tailwind class strings **exactly** as written in the mockup.

## 3. HOME (`design/home.html`)

- [ ] `<head>`: title, meta description, canonical, Open Graph + Twitter cards, `WebSite` JSON-LD with `SearchAction` (support `/?q=` to prefill the search), `FAQPage` JSON-LD that matches the visible FAQ.
- [ ] Sticky glassmorphic navbar: logo; desktop links (Exams, Daily Quiz, Typing, Community, FAQ); Ctrl+K trigger button; primary CTA; mobile quick-search icon + hamburger (open/close icon swap) + mobile drawer.
- [ ] Dark split hero: dot-grid layer, pulsing emerald badge, headline, subheadline, live search input + Go button (synced with the explorer search), popular shortcut chips, trust-stats row.
- [ ] Hero CBT mini-preview card: soft glow, micro label, CBT header with live score (`+2.00 / −0.25` maths) and timer, 3 subject tabs (Quant / Reasoning / GK) showing answered/correct state, question, clickable A–D options, instant 1-line shortcut explanation, "n / 3 attempted", Reset + Next buttons.
- [ ] Live weekly-mock strip: countdown D/H/M/S to **next Sunday 21:00 IST**.
- [ ] `#exams` explorer: synced search with clear button, category filter pills (SSC / Railways / Police / Banking) with active styling, 8 featured cards, "More exam hubs" strip (other 8), empty state with "reset filters".
- [ ] AdSense slot #1 and #2 (both `ClsSafeAdSlot`).
- [ ] Bento grid (4 cards): CBT experience with mini palette + legend, chapter-accuracy heatmap bars, zero-login flow visual, 1-click scorecard PNG preview with score ring.
- [ ] `#daily-quiz` widget: progress dots, subject tag, "Q n of 3", options with correct/wrong feedback + explanation, final result view (score, headline, subtext), Reset, **WhatsApp share**, Next.
- [ ] `#typing` widget: 30 s timer, live WPM + accuracy, passage rendered per character (correct / wrong / current styling), input box, status message, Restart.
- [ ] `#community`: Telegram, YouTube, WhatsApp, Facebook cards (via the `/telegram/` etc. redirects).
- [ ] `#faq` accordion (5 questions).
- [ ] 4-column dark footer: brand + mission + social icons, SSC & Railway hubs, Police/State/Banking, Tools & Trust.
- [ ] Ctrl+K / Cmd+K command palette: modal, input, filtered results (matches name, subtitle, category, keywords), arrow-key selection, Enter to open, Esc to close, "no match" state.
- [ ] Mesh gradients and micro-animations from the mockup's custom CSS block.

**Mock-only (do not ship):** the "interactive preview navigation toast" (links navigate for real), the hard-coded exam counts like "45+ Mocks" (use real counts from the DB, fall back to hiding the pill when 0).

## 4. EXAM HUB (`design/exam-hub.html`)

- [ ] SEO head, `BreadcrumbList` JSON-LD (Home → exam), canonical, `index, follow`.
- [ ] Sticky header (Home, Mock Tests, PYQs, Daily Quiz, Typing-Tool, Sign In) + mobile dropdown.
- [ ] Hero band: breadcrumb, chips ("Bilingual: Hindi & English", "80 Questions • 160 Marks • 60 Mins"), H1, intro, **Quick Launch box** ("Instant Start (Zero Login)", "Start Free Mock Test 1 →", "60 Mins • −0.25 Negative Marking").
- [ ] 2×2 grid of cards, each with icon badge (FM / PYQ / SM / SP), title, subtitle, `EN / हिं` pill, 5 rows (name + Free badge + Start / Attempt / Practice / Solve), "View All …" link:
  1. Full Mock Tests → `/[exam]/mock-test/`
  2. Shift-wise PYQs → `/[exam]/previous-year-question-papers/`
  3. Subject-wise Mock Tests (15-min / 10-min sectional drills, 20 Qs) → `…/mock-test/#subject-wise`
  4. Subject-wise PYQs → `…/previous-year-question-papers/#subject-wise`
- [ ] Exam-pattern reference table (Part A–D, questions, max marks, total + composite duration). Values come from `exam_sections`.
- [ ] 4-column SEO silo footer.
- [ ] Rows come from the DB (newest 5 per box); the page is ISR.

## 5. ATTEMPT / CBT (`design/attempt-cbt.html`)

Stage 1, instructions (before the timer starts):
- [ ] Top bar: logo, "← Back to {Exam} Hub", exam name + "Bilingual: English & हिंदी".
- [ ] Title + subtitle; 4 summary tiles (Total Duration, Questions/Marks, Correct +2.00, Negative −0.25).
- [ ] Exam Pattern & Covered Syllabus table (section, Qs/Marks, key topics, Hindi + English topics for Part D).
- [ ] Palette status legend with all **5** symbols.
- [ ] Choose Default Language: English / हिंदी (note: switchable per question later).
- [ ] **Agree checkbox** gates the "I am Ready to Begin →" button.

Stage 2, live runner:
- [ ] Header: logo + test title, "Syllabus & Info" button (opens modal), EN / हिं switcher, "Time Left" timer (amber, turns rose at ≤ 02:00), mobile "Palette" button.
- [ ] Section tabs.
- [ ] Sub-header: "Question No. X of N", section badge, per-question "Time: mm:ss", marks chip (`+2.0` / `−0.25`).
- [ ] Scrollable question body (rich text), 4 options A–D (selected = blue border, ring, filled badge).
- [ ] Bottom action bar: Mark for Review & Next, Clear Response, ← Previous, Save & Next →.
- [ ] Right sidebar: candidate strip ("Guest Aspirant" / avatar initials, or the signed-in name; "Auto-Save Active"), live counts (Answered / Not Answered / Not Visited / Marked), palette grid (rectangles for answered / not answered, circle for marked, emerald dot for answered + marked, ring on current), Submit Test.
- [ ] Mobile palette drawer with close button.
- [ ] Submit modal: summary table by state, "Resume Test" / "Yes, Submit Now".
- [ ] Syllabus modal ("SSC GD Syllabus & Marking Rules").
- [ ] Auto-save to `localStorage`; clear on submit.

Stage 3 (inline scorecard) is **replaced by `/result/[testSlug]/`**. Carry over its two actions to the result hero: **Re-Attempt Test** and **More {Exam} Tests →**.

**Mock-only (do not ship):** the "Demo Note", the 8-question sample bank, the client-side scoring code.

## 6. RESULT (`design/result.html`)

- [ ] `noindex`, canonical `/result/{testSlug}/`, print styles (`no-print`, `print-break-avoid`).
- [ ] Sticky global nav with **live EN / हिंदी UI toggle** (re-translates the whole page, 114 keys), Sign In (or avatar when signed in), mobile hamburger + drawer.
- [ ] Breadcrumb + print utility strip.
- [ ] Hero: navy accent stripe, title, "Loaded from saved attempt" pill (`localstorage-pill`), attempt timestamp.
- [ ] Hero actions: 1-click branded scorecard PNG download + Customize; dynamic **score-band YouTube strategy CTA**.
- [ ] Part D switcher (Hindi / English).
- [ ] 5 KPI cards: score ring (% + value + negative-marks note), accuracy (tag, value, sub-text, bar), attempt breakdown (attempted / right / wrong / skipped), time taken (value, avg sec per question, bar), UR cutoff meter (percentile pill, "n marks shy of UR Benchmark (120)", "Target: 120.00 / 160", fill bar with a marker at 75%).
- [ ] Social loop: Facebook group score + state thread with **Copy caption**; WhatsApp friend challenge (dynamic `wa.me` link); Telegram formula PDF + daily mocks; YouTube full 80-Q timestamped solution; secondary pills (WhatsApp channel, Instagram reels); collapsible **UTM link inspector**.
- [ ] AdSense slot #1.
- [ ] Chapter-wise section: CSV + Clean HTML export buttons; Part A–D filter tabs (Part D label follows the chosen variant); status pills (All / Strong / Average / Needs Focus); live search; sortable headers (#, Total, Att., Right, Wrong, Skip, Net Marks, Accuracy) with sort indicators; per-row YouTube timestamp link + practice link; right/wrong/skip bars; GRAND TOTAL / FILTERED TOTAL row; row-count note.
- [ ] Top 3 Strongest and Top 3 Weakest lists (weakest rows have a Practice → button).
- [ ] **Weakest-chapter diagnostic banner** ("#1 Priority Diagnostic", wrong + skipped counts, PYQ link `/{exam}/previous-year-question-papers/chapter/{chapterSlug}/`, YouTube timestamp link with UTM).
- [ ] **Continue Your Streak**: 4-card preview-first grid; card 2 adapts to the weakest subject.
- [ ] AdSense slot #2.
- [ ] Bilingual question review: filter chips (All / Right / Wrong / Skipped with counts), per-question YouTube Short (45 s) and Facebook doubt pills, bookmark (new, signed-in).
- [ ] 4-column SEO silo footer.
- [ ] **Customize scorecard modal**: name / state / category inputs, live 1080×1080 canvas preview, download; toast container.
- [ ] Stage 3 carry-overs: Re-Attempt Test, More {Exam} Tests →.

**Mock-only (do not ship):** the "3 verified score profiles" switcher (balanced / topper / …), the hard-coded `PROFILES` and chapter scores, `previewUrl` stubs.
**Reuse as-is:** the 114-key EN/HI dictionary in the mockup goes straight into `src/lib/i18n.ts`. Do not re-translate.

## 7. Pages with no mockup (build in the closest visual language)

`/dashboard/*`, `/login/`, `/mock-tests/`, `/previous-year-question-papers/`, `/[exam]/mock-test/` and `/[exam]/previous-year-question-papers/` list pages, `/[exam]/previous-year-question-papers/chapter/[chapterSlug]/`, `/daily-quiz/`, `/typing-tool/`, legal pages. Reuse the **result page** tokens, nav and footer for dashboard and login, and the **hub** card/row components for list pages. Standalone daily-quiz and typing pages reuse the home widgets' markup. Log each in `DEVIATIONS.md` as "no mockup".

## 8. Data fixtures to extract from the mockups

So tests render the same content as the mockups, extract these into `tests/fixtures/`:
- `home.json`: `HERO_QUESTIONS`, `DAILY_QUESTIONS`, `TYPING_PASSAGE`, `EXAM_HUBS`, FAQ items.
- `attempt.json`: the `QUESTIONS` bank.
- `result.json`: `CHAPTERS`, `PROFILES.balanced` (58 right / 10 wrong / 12 skipped → 113.50 net), and the sample question list.
