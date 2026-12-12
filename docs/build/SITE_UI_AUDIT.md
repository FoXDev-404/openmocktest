# OpenMockTest UI audit

The published Worker served as the before reference. The after captures come from the local production build at 1440 × 900 and 390 × 844. The route audit covers all 16 exam hubs and their mock and PYQ listings, global listings, practice tools, informational pages, login, dashboard redirects, a mock attempt, a PYQ attempt, a chapter URL and a result. CBT, results, practice data and signed-in dashboard views use isolated fixtures where needed. The application has no standalone signup page or site-wide dark mode.

| Area | Before | Local design |
|---|---|---|
| Header | Home, exam hubs, CBT and account pages used different colors, brand layouts, mobile controls and gutters. | The shared header owns the brand, navy surface, height and responsive container. Existing page navigation, search, language and account controls are passed into it. The live CBT retains its compact toolbar in matching navy. |
| Footer | Home, hub, CBT and results grouped links differently and used different type, spacing and background colors. | The shared footer groups all exam hubs, legal pages, practice tools and community links. EN and HI result and account pages keep translated footer labels. |
| Colors | Navy, slate, cobalt and amber competed for primary actions. | The shell uses navy `#0f2544`. Primary controls use cobalt `#1d4ed8`. The canvas is `#f8fafc` with white surfaces and slate text. Exam statuses and answer feedback retain their semantic colors. |
| Typography | Several page-specific treatments made headings and controls feel unrelated. | Plus Jakarta Sans is used for display headings, Inter for body, Noto Sans Devanagari for Hindi fallback and JetBrains Mono for exam numbers and timers. |
| Cards, fields and tables | Similar panels used different borders, corner radii, shadows and field backgrounds. | Shared card, dialog, field and table classes use the same surface and border tokens. Cards use 16 px corners and a lightweight shadow. Fields and buttons use 12 px corners and a visible keyboard focus outline. |
| Buttons, links and modals | Equivalent actions used different blues, navy fills and shapes. Overlay elevation varied. | Shared primary and secondary action styles, cobalt links, and a common dialog surface cover login, settings, practice, search and CBT submission. |
| Spacing | The public, account and test shells used different gutters and header heights. | The shell uses a 64 px row, a maximum content width of 1280 px and fluid 16–32 px side gutters. Content layouts remain responsive to the needs of each page. |

Screenshot collections are under `design/diffs/site-audit/`. The signed-in dashboard captures are `design/diffs/dashboard-*.png`. The structural route audit lives in `tests/audit/site-ui.spec.ts`.

The original HTML mockups remain available for reference. Chrome and footer differences against those mockups are expected because the global style replaced page-specific designs. The legacy visual threshold remains 2%.

## Verification

- Local typecheck, lint and production build exited 0. Vitest reported 115 passing tests and three database tests skipped.
- The combined Playwright run passed 146 tests. That includes 68 route cases at each viewport and ten existing end-to-end checks. The route cases asserted the shared header and footer, checked for horizontal overflow and reported no page exceptions or application console errors. An additional fixture-backed baseline run passed six cases against the published site.
- Legacy structural parity exited 1. The result page passed. The home, hub and CBT references still expect their former page-specific footer copy or link count.
- Legacy visual comparison exited 1. Home has different full-page heights at both widths. The hub and result headers exceed 2% at both widths, and the CBT blueprint exceeds 2% on mobile. The active CBT screenshots stayed within 2% at both widths.
- The audit used a guest session on the published pages. Signed-in dashboard views, the CBT papers and result details were checked with isolated fixtures locally. The chapter drill was checked as an empty-catalog 404.
