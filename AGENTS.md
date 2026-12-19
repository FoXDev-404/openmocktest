# OpenMockTest.com: Agent Rules

Free, bilingual (English / हिंदी) CBT mock-test platform for Indian govt-exam aspirants (SSC, Railways, State Police, Banking).
Plan: `docs/build/BUILD_STEPS.md`. Progress: `docs/build/PROGRESS.md`. UI + feature spec: `docs/build/FEATURE_PARITY.md`. Visual source of truth: `design/*.html`.

## Working agreement
1. Work on ONE step at a time. Read `PROGRESS.md`, then only the current step's section in `BUILD_STEPS.md`, then only the matching page section in `FEATURE_PARITY.md`.
2. Before editing, post a short plan: files to create/change and any decision you need from me. If the step is marked **[PLAN FIRST]**, stop after the plan and wait for my approval.
3. Write code to disk. Never paste whole files into chat.
4. A step is done only when its verification commands pass. Run them, quote the exit status. Never say "should pass".
5. If a check still fails after 3 fix attempts, stop and report. Never weaken types, lint rules, or tests to get green.
6. Do not add dependencies that are not listed below or in the step. Do not change pinned versions. Ask first.
7. No placeholders, `TODO`, mock implementations, or fake data in shipped code. Test fixtures are the only exception.
8. If the spec is ambiguous or two rules conflict, ask. Do not guess silently.
9. After each step: update `PROGRESS.md`, then `git add -A && git commit -m "step N: <summary>"`. Never `git push`.
10. Reply format after a step: (a) step number, (b) files created/changed, (c) commands run with results, (d) UI deviations logged, (e) open issues or decisions for me. Under 25 lines.

## UI fidelity (same UI as the mockups)
1. **Port, don't redesign.** For every page, open its mockup in `design/` and convert it into React components: same DOM structure, same element order, same text, same **Tailwind class strings, unchanged**. Replace only the demo data with real data.
2. **Tailwind CSS 3.4**, not v4. The mockups use the v3 Play CDN; v4 changes borders, rings, shadows and radii, which would change the look.
3. Copy every `<style>` block and any `tailwind.config` from the mockups verbatim into `globals.css` / `tailwind.config.ts`.
4. Every visible string comes from the mockup. Put them in `src/lib/i18n.ts`. Reuse the result dictionary keys (`en`/`hi`: currently 151 keys each, plus scoped page/tool copy namespaces); don't re-translate.
5. Keep the mockup's element `id`s on matching elements (the parity tests use them).
6. Do **not** ship mock-only items (listed per page in `FEATURE_PARITY.md`): preview toast, demo profile switcher, "Demo Note", hard-coded sample data, `cdn.tailwindcss.com` script.
7. Any change you make to a mockup's markup or classes goes in `docs/build/DEVIATIONS.md` with the reason. Unlogged deviations are bugs.
8. Routes come only from `src/config/routes.ts` (reconciled map in `FEATURE_PARITY.md`). Footers and nav render from `src/config/exams.ts`. `trailingSlash: true`.
9. After each UI step: run `npm run parity` and `npm run visual`, save screenshots to `design/diffs/`, and list remaining differences.
10. Pages with no mockup reuse the closest mockup's tokens and components and are logged as "no mockup".

## Stack (pinned)
- Next.js **15** App Router (so `middleware.ts` stays valid), React 19, TypeScript `strict`, **Tailwind CSS 3.4** (+ `postcss`, `autoprefixer`)
- zod, zustand, @tanstack/react-query, lucide-react, sanitize-html, vitest, @playwright/test, pixelmatch + pngjs (dev only, visual diff)
- Auth: Supabase Google OAuth (PKCE) via `@supabase/ssr` + `@supabase/supabase-js`
- DB: Supabase Postgres. ORM: `drizzle-orm` + `drizzle-kit` with the **`postgres` (postgres.js) driver**, NOT `pg`. Use `prepare: false`, `max: 1`, through the Supavisor transaction pooler (port 6543).
- Hosting: Cloudflare Workers via `@opennextjs/cloudflare`. Images: Cloudflare R2 (never Supabase Storage).
- Two data paths:
  - Drizzle (server only): catalog reads, imports, grading writes.
  - supabase-js: Auth, plus RLS-protected reads of the signed-in user's own rows.
- Workers rule: create the DB client inside each request handler via `getDb()`. No module-level connection.

## Product rules (never violate)
1. **Guest-first.** Every mock, shift PYQ, subject drill, Daily Quiz and Typing Test works with zero login and zero OTP. Google sign-in is optional and only adds: saved history, guest-to-cloud sync, re-attempt comparison, all-time weak chapters, bookmarks with notes, auto-filled scorecard.
2. **No OCR or ML in the app.** Datasets are prepared offline as JSON. No Python, PaddleOCR, Tesseract or inference code in this repo's runtime.
3. **No answer-key leaks.** `GET /api/mocks/[slug]/paper` returns `PublicQuestion` (no `correct_index`, no `explanation`, no raw `sourceExam`). All 5 server-only tables—`questions`, `mock_test_questions`, `daily_quizzes`, `score_histogram`, `guest_grade_receipts`—have **no anon/authenticated RLS policies or grants**. Only server code reads them. Exception: the 3 marketing questions in the home hero preview are static config (`src/config/hero-preview.ts`) and ship with answers by design.
4. **Server-side grading only.** Never trust a client score. All grading uses the pure functions in `src/lib/grading.ts`, from raw selected option indices.
5. **Free-tier DB budget (500 MB / 5 GB egress).** One compact row per attempt in `test_attempts` (`responses_json`, `chapter_summary_json`). Never one row per question. Prerendered public pages are served via read-only `staticAssetsIncrementalCache` + `enableCacheInterception: true` (`open-next.config.ts`; HTML refreshes on deploy), while dynamic paper/catalog/quiz reads use `PUBLIC_PAPERS` KV + `Cache-Control`.
6. **No client writes** to `test_attempts` or `user_chapter_stats`. RLS grants `SELECT` where `auth.uid() = user_id` only. All writes go through API routes. The service-role key lives only in `src/lib/supabase/admin.ts` (starts with `import 'server-only'`).
7. **SEO and AdSense hygiene.**
   - `robots: { index: false, follow: false }` via page metadata on: canonical CBT attempt pages (`/rrb-ntpc-{graduate,undergraduate}/{mock-test,pyq}/[slug]/attempt/`, `/ssc-cgl/pyq/[slug]/attempt/`, `/ssc-gd/pyq/[slug]/attempt/`), generic CBT routes (`/[exam]/mock-test/[set]/`, `/[exam]/previous-year-question-papers/[paper]/`), `/result/*`, `/dashboard/*`, `/login/`. Do not `Disallow` these in robots.txt (the noindex must stay crawlable).
   - Every AdSense unit renders inside `<ClsSafeAdSlot />` (`min-h-[100px] my-8`). Global CSS: `ins.adsbygoogle[data-ad-status="unfilled"] { display: none !important; }`.
   - No ad slots on CBT pages (accidental-click policy risk during a timed test).
8. **Strict TypeScript.** No `any`, no `@ts-ignore`, no non-null `!` on external data.
9. **Rich text.** Sanitize at import time with an allow-list: `u, sup, sub, strong, b, em, i, br, p, ul, ol, li`, no attributes. Render question HTML only through `<RichText>`, the one place allowed to use `dangerouslySetInnerHTML`.
10. **Public pages stay static.** Read auth state client-side on public pages. Middleware runs only on the routes in its matcher (Step 5).

## Security and API conventions
- Every route validates input with zod, caps body size at 64 KB, returns `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.
- `PATCH /api/profile` may never write `role`.
- Admin routes compare `ADMIN_IMPORT_SECRET` in constant time.
- Rate limiting is done with Cloudflare rules (documented in `docs/DEPLOY.md`). No in-memory limiters; Worker isolates don't share memory.
- Redirect targets (`next` params) must be same-origin relative paths.

## Conventions
- Layout: `src/app`, `src/components`, `src/lib` (pure logic), `src/server` (server-only), `src/db`, `src/config`, `src/store`, `src/types`, `tests/{unit,integration,e2e,parity,visual,fixtures}`, `data/{datasets,scripts}`, `design/` (read-only mockups).
- Timestamps in UTC; display in `Asia/Kolkata`.
- No leftover `console.log`.

## Commands
`npm run dev | build | start | cf:build | preview | deploy | cf-typegen | typecheck | lint | test | test:integration | test:e2e | parity | visual | design:css | import:dry | import | import:ssc-cgl | import:ssc-gd | audit:ntpc | quiz:schedule`

## Env var names (never commit values; keep `.env.example` current)
`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` (pooler, 6543), `ADMIN_IMPORT_SECRET`, `NEXT_PUBLIC_ADSENSE_CLIENT`, `NEXT_PUBLIC_R2_PUBLIC_BASE_URL`, `NEXT_PUBLIC_SHOW_AD_PLACEHOLDER`, `NEXT_PUBLIC_ENABLE_UTM_INSPECTOR`, `NEXT_PUBLIC_ENABLE_BLUEPRINT_JSON`, `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` (local dev only), `TEST_DATABASE_URL`, `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, `TEST_SUPABASE_SERVICE_ROLE_KEY` (tests only)
