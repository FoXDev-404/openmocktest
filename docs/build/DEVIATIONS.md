# UI deviations

Every change from a mockup's markup or classes is logged here with a reason.
Unlogged deviations are bugs.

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
