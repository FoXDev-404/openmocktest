# Progress

| Step | Status | Notes |
|---|---|---|
| 1 Bootstrap + tokens | done | Next 15.5.29, Tailwind 3.4.17, OpenNext 1.20.20. Bundled Worker: 3983.66 KiB total / 823.30 KiB gzip. i18n seeded with 132 EN/HI keys from `design/result.html` (spec said 114; mockup is authoritative). |
| 1B Fidelity tooling | done | `design/.compiled.css` (Tailwind 3.4, 517 ms). Fixtures: home 10.9 KB (3 hero, 3 daily, 16 hubs, 5 FAQ, typing passage); attempt 8.0 KB (8 questions, 3600 s); result 32.5 KB (37 chapters, balanced = 58 right / 10 wrong / 12 skipped / 113.50 net). Parity lists 4 pages, all skipped until built. |
| 12a Home page (pulled forward) | done | Ported `design/home.html` section by section at the user's request, before Steps 2–11. Parity: 63 ids, 31 headings, 83 texts, 35 hrefs, 0 missing. Visual: 0.11% @ 1440x900, 0.08% @ 390x844. Static `/` build: 26 kB page / 129 kB first load. Added `vitest.config.mts` + home-config unit tests (4 passing). |
| 2 Schema | done | 15 tables, request-scoped postgres.js client, and `0001_init.sql` with RLS, grants, the signup trigger, and the score bucket function. Typecheck, Drizzle generate and check, lint, and unit tests passed. The migration and permissions passed an isolated Postgres smoke test using PGlite with Supabase-compatible roles and Auth stubs. |
| 3 Dataset importer | done | Updated for the manually reviewed CEN 06/2025 NTPC practice edition: the preflight validates 48 language-specific papers, 4,800 questions, and 262 referenced image assets (378 PNGs on disk); answer indices/order are preserved. Added one-transaction folder import, fixed-language metadata, nullable translation fields, and 10-decimal penalty storage. The default dataset and adapter fixture now point at `data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Manually-Reviewed/`. Dry run, adapter/validator tests, and typecheck pass. No DB writes or R2 upload performed. |
| 4 Grading engine | done | Added pure attempt grading, chapter rankings, score bands, histogram percentiles, and typing results. Both Part D variants matched the balanced fixture (113.50/160, 85.29% accuracy). Three NTPC mistakes across three chapters deducted 1.00 overall. All 51 unit tests, typecheck, and lint passed. |
| 5 Auth + middleware | done | Added Supabase SSR/PKCE clients (`client`, `server`, `admin`), narrow-matcher `middleware.ts` with `/dashboard/*` → `/login/?next=` redirect, `safeNext()`, `/login/` (`noindex`), `/auth/callback/`, `requireUser()`, `ResultHeader`/`ResultFooter`, and `docs/DEPLOY.md`. Typecheck, lint, unit tests (68 passed), and `next build` passed. |
| 6 API routes | done | Added `src/server/{http,papers,attempts,daily-quiz,dashboard,user-data}.ts` and all 12 API routes (`/api/mocks/[slug]/paper`, `/api/attempts/{grade,submit,sync,[id]}`, `/api/dashboard/summary`, `/api/bookmarks`, `/api/profile`, `/api/typing/score`, `/api/daily-quiz/{,check,record}`). Typecheck, lint, unit tests (75 passed, incl. payload leak & role-update guards), and `next build` passed; `tests/integration/attempts.test.ts` skips clearly without `TEST_DATABASE_URL`. |
| 7 CBT page | done | Synced `design/{attempt-cbt,exam-hub}.html` from `Theme To Use UI/` (excluded from git); added `src/lib/cbt.ts`, `useCbtStore` (`omt:attempt:<testSlug>`), React Query `Providers`, `CbtBlueprintLanding`, `CbtRunnerOverlay`, `CbtSubmitModal`, and both `noindex`/ad-free CBT routes (`/[examSlug]/mock-test/[setSlug]/`, `/[examSlug]/previous-year-question-papers/[paperSlug]/`). Unit tests (96 passed, 3 integration skipped), typecheck, lint, `next build`, parity (62 ids, 45 headings, 57 texts, 11 hrefs, 0 missing), and visual (`1.48%` / `1.06%` desktop, `1.86%` / `1.62%` mobile, limit 2%) all passed. |
| 8 Result: core | done | Added `buildUtm` (`src/lib/utm.ts`, 4 unit tests), `loadUnsyncedAttempt`/`clearUnsyncedAttempt` (`useCbtStore`), signed-in avatar/active-nav support in `ResultHeader`, `GuestSyncBanner`, `ResultAdSlot`, `ResultCoreView`, `ResultPageClient`, and `noindex` `/result/[testSlug]/`. Unit tests (100 passed, 3 skipped), typecheck, lint, `next build`, parity (`result`: 68 ids, 113 i18n keys, 17 headings, 117 texts, 129 hrefs, 0 missing), and top-half visual diffs (`0.00%`–`0.51%` desktop/mobile, limit 2%) passed. |
| 9 Result: analysis | done | Chapter report, filtered CSV and printable HTML, diagnostics, published paper previews, bilingual answer review, bookmarks and 1080×1080 scorecard. Unit tests (102 passed, 3 DB tests skipped), typecheck, lint, build, parity and visual checks passed. Production-build browser checks covered guest exports and Hindi PNG download. Latest result visual differences ranged from 0.00% to 1.71% (limit 2%); the attempt-derived diagnostic recovery sentence is masked in pixel comparison. |
| 10 Dashboard | done | Protected overview, same-test changes, weak chapters, bookmark notes, settings and confirmed account deletion. Unit tests (107 passed, 3 DB tests skipped), typecheck, lint, production build, dashboard browser tests, parity and visual checks passed. Local Auth and REST fixtures covered the signed-in views at 1440 and 390 px. Deletion was tested with a mocked admin client. No live data was changed. |
| 11 Hub, lists, SEO, legal | done | Interactive CEN 06/2025 NTPC hub, four-card hubs for other exams, published listings, chapter CBTs, SEO, informational pages and social redirects. Typecheck, lint and build passed. Unit tests 110 passed, 3 DB skips. Browser tests 4 passed, isolated dashboard test skipped. All 4 parity and 4 visual checks passed. NTPC bands 0.00%–1.41%. |
| 12 Home + tool pages | done | Static Daily Quiz and Typing Tool routes share guest-first home widgets. Catalog counts and typing passages use the practice API. The server grades quiz answers and recalculates signed-in typing metrics. Unit tests 114 passed, 3 DB skips. Typecheck, lint, production build, 9 browser tests, 4 parity and 4 visual checks passed. Full-page home differences were 0.12% desktop and 0.16% mobile. |
| 13 Tests + deploy docs | todo | |

## Decisions

- The spec's four mockups are canonical in `design/`. The second home upload was kept as
  `design/home-weekly-alt.html` for reference only; it is not part of parity/visual tests.
- `design/home.html` is `openmocktest_com_free_government_exam_mock_tests.html`, as required by
  `FEATURE_PARITY.md` section 0.
- Fixtures are generated by `node --experimental-strip-types data/scripts/extract-fixtures.ts`
  (parses the mockup JS constants). The `result.json` balanced profile was checked against
  `FEATURE_PARITY.md` section 8: 58 right / 10 wrong / 12 skipped / 113.50 net.
- `design/parity-map.json` starts every page with `"built": false`. Each UI step flips only its
  own page. Skips are declared at `describe` level so unbuilt pages never need a browser.
- Playwright's Chromium/headless-shell binaries are installed locally (not repo files); run
  `npx playwright install chromium` once on a new machine before `npm run parity` / `npm run visual`.
- The home port was pulled ahead of Steps 2–11 at the user's request (`home` `built: true`), Step 7 enabled `attempt-cbt` (`built: true`), and Step 8 enabled `result` (`built: true`). Step 11 enabled `exam-hub` at `/rrb-ntpc/`.
- Step 12 replaced static exam counts and quiz and typing examples with public API reads. The three marketing questions in the hero remain static by design.
- The weekly countdown targets the next Sunday 21:00 IST. Both home ad slots render the mockup
  placeholder when `NEXT_PUBLIC_ADSENSE_CLIENT` is unset, so layout stays CLS-safe in dev and CI.
- `npm run test` runs Vitest against `tests/unit` + `tests/integration` only. Playwright owns
  `npm run parity`, `npm run visual` and `npm run test:e2e`.
- The reviewed NTPC folder replaced the earlier dataset folder (removed by the user).
  `DEFAULT_DATASET` in `data/scripts/import-dataset.ts`, the adapter test fixture, and the
  Step 3 verify command all point at the reviewed folder.

## Known issues

- The cross-page navy/cobalt theme passed structural parity and built-in browser checks. The original mockups still cause four visual checks to fail at the unchanged 2% limit. See the shared site chrome section of `docs/build/DEVIATIONS.md` for the desktop and mobile results.

- The hosted Supabase schema is applied: both Drizzle migrations are journaled (15 tables, 11 public policies) and the catalog is empty. The SQL-editor policy review is still pending.
- Real dataset import is blocked on R2: the Cloudflare account returns `10042` "Please enable R2 through the Cloudflare Dashboard", and `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` is empty. The importer intentionally refuses image-bearing papers without it. After R2 is enabled: create the images bucket, enable public access, upload the 378 PNGs, set the base URL, then run `npm run import -- data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Manually-Reviewed --publish`.
- The reviewed practice edition records 1,632 edits and 4 same-topic replacements; it is not an official answer key. Review the new chapter labels (title-cased source slugs, not translated Hindi) before publishing.
- Step 11 used isolated fixtures and a local build without a database. Confirm the published catalog and chapter links against a migrated test DB before launch.
- Set the publisher ID in public/ads.txt and configure both hub ad slots before enabling ads. Contact currently uses the configured Facebook group.
- Step 12 verification used isolated API fixtures. Check the migrated DB for a scheduled set of three published questions per IST day and an English typing passage before launch. The signed-in score endpoint accepts passageId, text and elapsedMs. It stores only the derived score metrics and duration.

- The isolated local preview loaded all 48 reviewed NTPC papers with 100 questions each and 262 reachable image assets. The home feature strip opens the English paper for 16 March 2026, Shift 1. The narrow CBT layout shows the question before the palette. The local typing passage and daily quiz were database entries for preview and are outside this commit.
