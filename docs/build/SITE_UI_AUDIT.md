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

## CBT brief follow-up

| Area | Cause and change |
| --- | --- |
| Question prose | The imported PDF text includes single hard breaks inside sentences. Shared rich-text rendering rejoins alphabetic continuations in questions and options across CBT, result review, the daily quiz and saved questions. It preserves explicit paragraphs, lists, numbered statements and mathematical symbols. |
| Chapter labels | The old question chip read the section syllabus and then showed the subject. Previous-year papers and drills now show the active question's existing chapter in the question metadata row, with separate English and Hindi labels. The section picker still shows the subject. The chapter chip is hidden if its translation is unavailable or the user is taking a full mock simulation. |
| Mobile layout | The expanded palette occupied the page even during answer entry. It can now be opened on demand. The narrow layout uses a section selector so long section names do not force horizontal scrolling. The branded toolbar accounts for viewport changes and safe areas. Question and option text wraps within the card. |
| Session controls | Exit previously returned to the overview immediately, and the generic Resume button reopened Question 1. Submit and exit now use native confirmation dialogs, and Resume returns to the saved question. Language changes keep the selected answers and the running deadline. |
| Language labels | The blueprint advertised a bilingual paper even when the dataset only supplied one language. The language badge, summary and FAQ now use the published paper's language. The live CBT localizes the controls and question metadata. |
| Loading and timing | The app validates the paper envelope, keeps the active paper stable while the user switches tabs, and resynchronizes the timer on visibility changes. The overview is memoized so question timing updates do not re-render its syllabus and navigation. |

The same published 27 March 2026, Shift 3 Hindi paper was used for the before and after screenshots. The screen captures are in `design/diffs/cbt-brief-{before,after}-{390,844,1440}.png`.

### Changed files

- CBT screens and controls use `src/components/cbt/{CbtBlueprintLanding,CbtPageClient,CbtRunnerOverlay,CbtSubmitModal}.tsx`, `src/lib/{cbt,i18n}.ts` and `src/app/globals.css`.
- Shared rendering uses `src/components/RichText.tsx`, `src/components/dashboard/Dashboard.tsx` and `src/lib/question-prose.ts`.
- The public practice payload reads the existing chapter fields through `src/server/papers.ts` and `src/types/domain.ts`. There are no schema, data or grading changes.
- Verification uses `tests/e2e/{cbt-usability,guest-cbt-flow,ntpc-language}.spec.ts`, `tests/unit/cbt.test.ts` and `tests/visual/visual.spec.ts`.
- The visual deviations and status are recorded in `docs/build/DEVIATIONS.md` and `docs/build/PROGRESS.md`.

### Final checks

- Browser interaction tests covered widths of 320, 360, 375, 390, 414, 768, 844 in landscape and 1440 pixels. Chromium and WebKit verified keyboard navigation, confirmation focus, language switching, resume, and practice topic visibility. The same published Hindi paper rendered without console or page errors at the three screenshot sizes, and a linked diagram loaded.
- Three of four legacy visual comparisons passed. The CBT desktop comparison measured 2.98% against the 2% threshold. At 390 px the toolbar measured 99 px against the reference's 107 px, the section selector measured 61 px against 51 px, and the expanded palette measured 521 px against 445 px.
