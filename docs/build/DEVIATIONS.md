# UI deviations

Every change from a mockup's markup or classes is logged here with a reason.
Unlogged deviations are bugs.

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
