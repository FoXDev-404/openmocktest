# OpenMockTest.com: Build Steps (for opencode)

Rules and stack: `AGENTS.md` (auto-loaded). UI + feature spec: `docs/build/FEATURE_PARITY.md`. Mockups: `design/*.html`. This file holds the steps; the `/step N` command reads only the section it needs.

---

## 0. One-time setup (you, not the agent)

```bash
mkdir openmocktest && cd openmocktest && git init
mkdir -p docs/build design .opencode/commands
# AGENTS.md            -> repo root
# BUILD_STEPS.md       -> docs/build/BUILD_STEPS.md
# FEATURE_PARITY.md    -> docs/build/FEATURE_PARITY.md
# copy and RENAME the mockups (keep only one of the two identical result files):
cp openmocktest_com_free_government_exam_mock_tests.html            design/home.html
cp gemini-code-1795957442000.html                                   design/exam-hub.html
cp gemini-code-1795957635617.html                                   design/attempt-cbt.html
cp ssc_gd_full_practice_set_1_result_chapter_wise_analysis_openmocktest_com.html design/result.html
touch docs/build/DEVIATIONS.md
```

Do **not** run `/init` (it rewrites AGENTS.md). Optional: also drop the Pinnacle PDF + OCR files into `data/source/` (they're only used offline for the real question dataset).

**`opencode.json`** (repo root):
```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": ["docs/build/PROGRESS.md"],
  "permission": {
    "edit": "allow",
    "bash": {
      "*": "ask",
      "npm run *": "allow",
      "npm install *": "ask",
      "npx *": "ask",
      "git status": "allow",
      "git diff*": "allow",
      "git add *": "allow",
      "git commit *": "allow",
      "git push*": "deny",
      "rm -rf *": "deny"
    }
  }
}
```
If opencode rejects the `bash` pattern syntax, check its permissions docs and keep the same intent: allow `npm run *` and local git, ask for the rest, deny push.

**`.opencode/commands/step.md`** (older opencode versions use `.opencode/command/`; try that if `/step` doesn't appear):
```markdown
---
description: Run build step N of OpenMockTest (usage: /step 3, /step 1B)
---
Execute build step $ARGUMENTS.

1. Read docs/build/PROGRESS.md and ONLY the section "STEP $ARGUMENTS" in docs/build/BUILD_STEPS.md. Do not read other steps.
2. If the step ports a mockup, also read the matching page section in docs/build/FEATURE_PARITY.md and open the mockup file named in the step.
3. Check prerequisites against PROGRESS.md. If any are not done, stop and tell me.
4. Post a short plan: files to create/change, and any decision you need from me.
5. If the step is marked [PLAN FIRST], stop and wait for my approval. Otherwise implement.
6. Run the step's verification commands exactly as written. After 3 failed fix attempts, stop and report.
7. For UI steps: run `npm run parity` and `npm run visual`, save screenshots to design/diffs/, list remaining differences.
8. Update PROGRESS.md and DEVIATIONS.md, commit, and reply in the format defined in AGENTS.md.
```

**`docs/build/PROGRESS.md`** (create with this content):
```markdown
# Progress
| Step | Status | Notes |
|---|---|---|
| 1 Bootstrap + tokens | todo | |
| 1B Fidelity tooling | todo | |
| 2 Schema | todo | |
| 3 Dataset importer | todo | |
| 4 Grading engine | todo | |
| 5 Auth + middleware | todo | |
| 6 API routes | todo | |
| 7 CBT page | todo | |
| 8 Result: core | todo | |
| 9 Result: analysis | todo | |
| 10 Dashboard | todo | |
| 11 Hub, lists, SEO, legal | todo | |
| 12 Home + tool pages | todo | |
| 13 Tests + deploy docs | todo | |

## Decisions
## Known issues
```

### Per-step loop
1. `/new` (fresh session per step keeps context small, which matters most on free models).
2. **Tab** to the Plan agent, run `/step N`, read the plan. **Tab** back to Build and say "approved, go".
3. Check verification output and `design/diffs/` screenshots. `/undo` if the step went wrong (it uses git).
4. If a session gets long, `/compact`. Use your strongest model for Steps 2, 4, 6 (schema, grading, APIs). Cheaper models are fine for UI ports.

---

## STEP 1: Bootstrap, design tokens, shared config
**Prereqs:** `design/` has the 4 mockups.

**Build**
- `create-next-app@15`: TypeScript, App Router, `src/` dir, ESLint. **Then install Tailwind 3.4** (`tailwindcss@3.4`, `postcss`, `autoprefixer`; create `tailwind.config.ts`, `postcss.config.mjs`). If the generator installs Tailwind v4, remove it and switch to 3.4.
- Install the dependencies listed in AGENTS.md.
- `tsconfig`: `strict`, `noUncheckedIndexedAccess`. ESLint: `no-explicit-any` and `ban-ts-comment` = `error`.
- `next.config.ts`: **`trailingSlash: true`**, `images.remotePatterns` from `NEXT_PUBLIC_R2_PUBLIC_BASE_URL`.
- `package.json` scripts: `dev`, `build`, `cf:build` (`opennextjs-cloudflare build`), `typecheck` (`tsc --noEmit`), `lint`, `test`, `test:integration`, `test:e2e`, `parity`, `visual`, `design:css`, `import:dry`, `import`.
- Cloudflare adapter: fetch and follow https://opennext.js.org/cloudflare/get-started (it changes often). Needs `open-next.config.ts`, `wrangler.jsonc` with `nodejs_compat`, and `initOpenNextCloudflareForDev()`.
- **Design tokens:** open all four mockups. Copy every `<style>` block and any `tailwind.config` verbatim into `src/app/globals.css` / `tailwind.config.ts`. Load fonts with `next/font/google` and expose as CSS variables: Inter, Noto Sans Devanagari, Plus Jakarta Sans, JetBrains Mono. Record any hub/attempt font choice in `DEVIATIONS.md`.
- `src/lib/i18n.ts`: `en` object, `type Dictionary = typeof en`, `hi: Dictionary` (compiler enforces key parity), `t(lang, key)`. **Seed it from `design/result.html`'s 114-key EN/HI dictionaries, verbatim.** Later steps add keys for the other pages.
- `src/config/routes.ts`: every route builder from the reconciled map in `FEATURE_PARITY.md` section 1, including `testPath(test)`, plus the 301 redirects (`/typing-test/` → `/typing-tool/`, `/about-us/` → `/about/`) in `next.config.ts`.
- `src/config/exams.ts`: the 16 hubs from the home mockup's `EXAM_HUBS` (id, name, url, category, categoryLabel, featured, subtitle, keywords, monogram, badgeBg). Footers and the command palette read this file.
- `src/config/social.ts` (URLs from env/config, no hard-coding in components).
- `src/components/ads/ClsSafeAdSlot.tsx` (`my-8 min-h-[100px]`, loads AdSense via `next/script` only if `NEXT_PUBLIC_ADSENSE_CLIENT` is set; global `unfilled` rule) and `src/components/RichText.tsx`.
- `src/types/domain.ts`:
  ```ts
  type Lang = 'en' | 'hi'; type OptionIndex = 0 | 1 | 2 | 3;
  type ResponseEntry = { sel: OptionIndex | null; t: number; m: boolean }; // t = seconds on question, m = marked
  type AttemptResponses = Record<string, ResponseEntry>; // key = question id
  ```
  Also `PublicQuestion` (no `correct_index`/`explanation`), `SolutionQuestion`, `PaperPayload`, `ChapterSummary`, `GradeResult` (finalized in Step 4).
- `.env.example`.

**Verify**
```bash
npm run typecheck && npm run lint && npm run build && npm run cf:build
npx wrangler deploy --dry-run --outdir bundled/   # record "Total Upload" size in PROGRESS.md
```

---

## STEP 1B: Fidelity tooling (mockup parity + visual diff)
**Prereqs:** Step 1.

**Build**
- `npm run design:css`: compile Tailwind 3.4 with `--content "design/*.html"` into `design/.compiled.css` (gitignored). Playwright serves each mockup with the `cdn.tailwindcss.com` request routed to this file, so mockups render offline and identically to the CDN.
- Extract fixtures into `tests/fixtures/` (see `FEATURE_PARITY.md` section 8): `home.json`, `attempt.json`, `result.json`. Write the extractor as `data/scripts/extract-fixtures.ts` (it parses the mockup's JS constants), and commit the generated JSON.
- `design/parity-map.json`: for each page: mockup file, app route, fixture, viewport list (1440×900 and 390×844), and an **ignore list** of mock-only ids/text (toast, demo profile switcher, demo note).
- `tests/parity/parity.spec.ts` (`npm run parity`): for each page, extract from the mockup all `id`s, `data-i18n` keys, headings, button/link text, and `href`s (after route reconciliation), then assert each exists in the rendered app page (unless ignored). Print a missing-items report per page.
- `tests/visual/visual.spec.ts` (`npm run visual`): screenshot mockup vs app for the same viewport and fixture with `pixelmatch`; fail when more than **2%** of pixels differ; write both screenshots and the diff to `design/diffs/<page>-<viewport>.png`. Mask elements that are time- or random-dependent (countdown, timestamps).
- Until a page is built, its parity/visual tests are `test.skip` with the reason "page not built yet", and each UI step un-skips its own.

**Verify**
```bash
npm run design:css && npm run typecheck && npm run lint && npm run parity -- --list
```
(`--list` prints the planned checks without failing on unbuilt pages.)

---

## STEP 2: Postgres schema, Drizzle, triggers, RLS  **[PLAN FIRST]**
**Prereqs:** Step 1.

**Build** `src/db/schema.ts`, `src/db/index.ts` (`getDb()`: postgres.js, `prepare: false`, `max: 1`, `DATABASE_URL`), `drizzle.config.ts`, `src/db/migrations/0001_init.sql` (generated tables + hand-written section for RLS, trigger, functions). Presentation data (monograms, badge colours, keywords) stays in `src/config/exams.ts`, not the DB.

**Catalog tables** (ids are `uuid default gen_random_uuid()` unless noted)
- `exams`: slug unique, name_en, name_hi, group_name (`SSC|Railways|Police|Banking`), default_duration_sec, default_marks_correct numeric(4,2), default_marks_wrong numeric(4,2), is_active, sort_order.
- `exam_sections`: exam_id, code (`A..D`), subject_key, name_en, name_hi, **topics_en, topics_hi** (the "Key Syllabus Topics" column), sort_order, question_count.
- `chapters`: slug unique, subject_key (`reasoning|gk|maths|english|hindi`), name_en, name_hi, sort_order.
- `mock_tests`: exam_id, slug unique (`ssc-gd-full-practice-set-1`), **set_slug** (`full-practice-set-1`), title_en, title_hi, **kind** (`full|subject|pyq_shift|pyq_subject|pyq_chapter`), duration_sec, total_questions, total_marks, marks_correct, marks_wrong, `cutoff_json` (`{"UR":120}`), youtube_url, `chapter_links_json` (`{ "<chapterSlug>": { "yt_t": 840, "drill_url": "/..." } }`), is_free default true, starts_at timestamptz null, source_label, is_published, published_at. Unique `(exam_id, kind, set_slug)`.
- `questions`: `external_id` text **unique not null**, chapter_id, text_en, text_hi null, options_en jsonb, options_hi jsonb null, passage_en null, passage_hi null, `correct_index` smallint check 0..3, explanation_en null, explanation_hi null, image_url null, difficulty smallint null, `part_d_variant` (`hindi|english`) null, source_exam, source_date, source_shift, `links_json` jsonb null (`{short, doubt}`), status (`draft|published`), created_at, updated_at.
- `mock_test_questions`: test_id, question_id, section_id, position. PK `(test_id, question_id)`, unique `(test_id, position)`.
- `daily_quizzes`: quiz_date date PK, question_ids uuid[] (exactly 3).
- `typing_passages`: lang, text, difficulty.

**User tables**
- `profiles`: id uuid PK references `auth.users` on delete cascade, display_name, state, category (`UR|OBC|EWS|SC|ST`), target_exam_slug, preferred_lang, part_d_choice, `role` (`user|admin`, default `user`), created_at.
- `test_attempts`: id, user_id, test_id, **`client_attempt_uid` uuid not null**, lang, part_d, `responses_json`, `chapter_summary_json`, score numeric(6,2), correct, wrong, unattempted smallint, accuracy numeric(5,2), time_taken_sec, attempt_no smallint, submitted_at. Unique `(user_id, client_attempt_uid)`. Indexes `(user_id, submitted_at desc)`, `(user_id, test_id)`.
- `user_chapter_stats`: PK `(user_id, chapter_id)`; cumulative attempted, correct, wrong, unattempted; updated_at.
- `user_bookmarks`: user_id, question_id, note (max 500 chars), created_at; unique `(user_id, question_id)`.
- `user_typing_scores`: user_id, wpm numeric(5,1), accuracy numeric(5,2), duration_sec, created_at.
- `user_daily_quiz_attempts`: PK `(user_id, quiz_date)`, score smallint.
- `score_histogram`: PK `(test_id, bucket int)`, count int. SQL function `bump_score_bucket(test uuid, bucket int)` does an upsert increment (for the percentile pill).

**Hand-written SQL**
- `on_auth_user_created` trigger → `handle_new_user()` inserts a `profiles` row (`display_name` from `raw_user_meta_data->>'full_name'`). `security definer`, `set search_path = ''`.
- Enable RLS on **every** table. Then `revoke all on all tables in schema public from anon, authenticated;` and grant back only what is listed here.
- Public `SELECT`: `exams` (active), `exam_sections`, `chapters`, `mock_tests` (published), `typing_passages`.
- **No policies at all** for `questions`, `mock_test_questions`, `daily_quizzes`, `score_histogram`.
- `profiles`, `test_attempts`, `user_chapter_stats`, `user_bookmarks`, `user_typing_scores`, `user_daily_quiz_attempts`: `SELECT` where `auth.uid() = user_id` (profiles: `id`). No insert/update/delete policies; all writes go through API routes.

**Verify**
```bash
npm run typecheck && npx drizzle-kit generate
```
**Human check** (Supabase SQL editor after applying the migration):
```sql
select tablename, rowsecurity from pg_tables where schemaname='public' order by 1;  -- all true
select tablename, policyname, roles, cmd from pg_policies where schemaname='public' order by 1;
-- confirm questions / mock_test_questions have NO rows here
```

---

## STEP 3: Dataset validator + idempotent importer
**Prereqs:** Step 2.

**Dataset JSON format** (`schema_version: 1`):
```json
{
  "schema_version": 1,
  "exam_slug": "ssc-gd",
  "chapters": [{ "slug": "analogy", "subject_key": "reasoning", "name_en": "Analogy", "name_hi": "सादृश्यता" }],
  "test": {
    "slug": "ssc-gd-full-practice-set-1", "set_slug": "full-practice-set-1", "kind": "full",
    "title_en": "…", "title_hi": "…", "duration_sec": 3600, "marks_correct": 2, "marks_wrong": 0.25,
    "cutoff": { "UR": 120 }, "youtube_url": null, "chapter_links": {},
    "sections": [
      { "code": "A", "subject_key": "reasoning", "name_en": "Part A: Reasoning", "name_hi": "भाग A", "topics_en": "Analogies, Coding-Decoding, …", "topics_hi": "…", "count": 20 },
      { "code": "D", "subject_key": "hindi", "name_en": "Part D: Hindi / English", "name_hi": "…", "topics_en": "…", "topics_hi": "…", "count": 20, "variants": ["hindi", "english"] }
    ]
  },
  "questions": [{
    "external_id": "ssc-gd-fs1-a-001", "section": "A", "chapter_slug": "analogy",
    "text": { "en": "…", "hi": "…" },
    "options": { "en": ["…","…","…","…"], "hi": ["…","…","…","…"] },
    "correct_index": 2,
    "explanation": { "en": "…", "hi": "…" },
    "passage": { "en": null, "hi": null },
    "image_url": null, "difficulty": 2, "part_d_variant": null,
    "links": { "short": null, "doubt": null },
    "source": { "exam": "SSC CGL 2024 Tier 1", "date": "2024-09-09", "shift": "Shift 2" }
  }]
}
```

**Build**
- `src/lib/validators/dataset.ts` (zod). Reject with a list of `path: message` errors. Rules: exactly 4 options per language present; `correct_index` 0..3; `external_id` unique in file; every `section` and `chapter_slug` exists; per-section counts match `count` (per variant when `variants` is set); `part_d_variant` only in sections with `variants`; `image_url` must use HTTPS on the configured image host or a bundled NTPC diagram path; Hindi optional except where the section's subject is `hindi`.
- `src/lib/sanitize.ts`: sanitize-html with the AGENTS.md allow-list, applied to text, options, passage, explanation.
- `data/scripts/import-dataset.ts` (run with `tsx`): accepts one normalized v1 JSON file or a native NTPC dataset folder for Graduate CEN 06/2025 or Undergraduate CEN 06/2024. Folder mode validates every native paper, preserves source order and answer indices, keeps English and Hindi papers separate, and imports the collection in one transaction. Upsert chapters by slug and questions by `external_id`; rebuild `mock_test_questions` in source order. New imports are drafts unless `--publish` is supplied. The old sample dataset under `data/datasets/` was removed; its validator fixture is now `tests/fixtures/valid-dataset.json`.
- The NTPC adapter stores a paper's fixed language on `mock_tests`, permits question content to be null for the other language, and stores the one-third penalty at 10 decimal places. Apply `src/db/migrations/0002_ntpc_language_and_precision.sql` before importing.
- The enriched NTPC edition treats source fields as text with deliberate `<br>` breaks. The adapter escapes markup and preserves comparison signs, then passes the result through the existing sanitizer. Grading calculates the +1 and −1/3 score in integer thirds before rounding it for the scorecard and stored result.
- `--replace-ntpc` validates the 24 English/Hindi shift pairs and purges obsolete rows in the collection transaction while keeping matching UUIDs and protected references. The post-import revalidation refreshes updated paper keys and evicts retired keys.
- After a real import, call `POST $NEXT_PUBLIC_SITE_URL/api/admin/revalidate` (header `x-admin-secret`) with tags `catalog` and `mock:<slug>`. If the env is missing, warn and continue.
- `src/app/api/admin/revalidate/route.ts`: constant-time secret check, then `revalidateTag`. The only admin route; it keeps sanitize-html and the importer out of the Worker bundle.
- `tests/fixtures/valid-dataset.json`: a minimal test-only normalized dataset; it is not published/imported.
- `tests/unit/dataset-validator.test.ts` and `tests/unit/dataset-adapter.test.ts`: validate the normalized schema and representative real English/Hindi source papers.

**Verify**
```bash
npm run test && npm run import:dry -- --replace-ntpc && npm run typecheck
npm run import:dry -- data/RRB-NTPC-UG-CBT1-CEN-06-2024-Clean
```

---

## STEP 4: Pure grading engine + unit tests  **[PLAN FIRST]**
**Prereqs:** Step 1.

**Build** `src/lib/grading.ts`. Pure functions only: no I/O, no `Date.now()`, no randomness. Formulas below are taken from the mockups' own JS, so numbers match the UI.

- `gradeAttempt({ questions, responses, marks, chapters })`: questions carry `{id, correct_index, chapterId, section, partDVariant}`. Unknown response ids are ignored; an invalid `sel` counts as unattempted.
- Overall: `netMarks = correct*mc − wrong*mw` (2 decimals); `attempted = correct + wrong`; **`accuracy = attempted ? correct/attempted*100 : 0`** (2 decimals).
- Per chapter: `total, attempted, right, wrong, unattempted, maxMarks = total*mc, netMarks, accuracy = attempted ? right/attempted*100 : 0`. **Status:** `attempted === 0` → `needs_focus`; `accuracy >= 80` → `strong`; `accuracy >= 65` → `average`; else `needs_focus`.
- `topStrongest(chapters, 3)`: attempted > 0 only, sort **`netMarks` desc, then `accuracy` desc**.
- `topWeakest(chapters, 3)`: sort by `(wrong*2.5) + (unattempted*1.4)` desc, ties by `netMarks` asc.
- `scoreBand(netMarks, totalMarks)`: `low` below 56.25% of total (90/160), `mid` below 75% (120/160), else `high`.
- `percentileFromHistogram(buckets, score)`: `(below + 0.5*equal) / total * 100`, 1 decimal; `null` when total attempts < 30 (the UI hides the pill).
- `typingResult({ typedChars, correctChars, elapsedSec })`: elapsed clamped to ≥ 1s; `wpm = typed ? round((correctChars/5) / (elapsedSec/60)) : 0`; `accuracy = typed ? round(correctChars/typedChars*100) : 100`. Same as the home mockup.
- Export final `ChapterSummary` / `GradeResult` types and update `src/types/domain.ts`.

**Tests** `tests/unit/grading.test.ts`
- Golden case from the result mockup (`PROFILES.balanced`): 80 questions, 58 right, 10 wrong, 12 unattempted, +2/−0.25 → net **113.50**, accuracy **85.29**, attempted 68.
- Boundaries: accuracy 80.00 → strong; 79.99 → average; 65.00 → average; 64.99 → needs_focus; attempted 0 → needs_focus. Score bands at 89.99 / 90 / 119.99 / 120 on 160 marks.
- Ranking tie-breaks, percentile < 30 attempts → null, typing edge cases (0 chars → accuracy 100, elapsed 0).

**Verify**
```bash
npm run test && npm run typecheck && npm run lint
```

---

## STEP 5: Supabase Google OAuth (PKCE), middleware, session helpers
**Prereqs:** Steps 1, 2.

**Build**
- `src/lib/supabase/client.ts` (browser), `server.ts` (`await cookies()`), `admin.ts` (`import 'server-only'`, service role), `middleware.ts` helper `updateSession`.
- Root `middleware.ts` with a **narrow matcher**: `/dashboard/:path*`, `/login/`, `/auth/:path*`, and the authenticated API routes (`/api/attempts/submit`, `/api/attempts/sync`, `/api/attempts/:id`, `/api/dashboard/:path*`, `/api/bookmarks`, `/api/profile`, `/api/typing/score`, `/api/daily-quiz/record`). Public pages and `/api/mocks/*` never go through it.
- Unauthenticated `/dashboard/*` redirects to `/login/?next=<path>`.
- `src/lib/safe-next.ts`: accepts only same-origin relative paths; unit-test it with open-redirect attempts.
- `/login/` page (no mockup; reuse result-page tokens): Google button using `signInWithOAuth({ provider: 'google', options: { redirectTo: '<origin>/auth/callback?next=…' } })`. `noindex`.
- `/auth/callback/route.ts`: `exchangeCodeForSession`, then redirect to the safe `next`.
- `src/server/auth.ts`: `requireUser()` for route handlers (401 JSON if missing).
- Start `docs/DEPLOY.md` with the human checklist: Google Cloud OAuth client; Supabase Google provider; redirect URLs for localhost and production.

**Verify**
```bash
npm run typecheck && npm run lint && npm run test && npm run build
```

---

## STEP 6: API routes  **[PLAN FIRST]**
**Prereqs:** Steps 2, 3, 4, 5.

**Build.** DB access in thin repository functions in `src/server/`. Payload building and grading orchestration stay pure and unit-testable. Shared helpers: `src/server/http.ts` (`ok`, `fail`, `parseBody` with the 64 KB cap).

- `GET /api/mocks/[slug]/paper`: returns `PaperPayload` with test meta, sections (incl. topics for the instruction screen), and `PublicQuestion[]` carrying **both languages**, `part_d_variant`, image URL, and no chapter data. `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` + ETag. Tagged `mock:<slug>`. 404 if unpublished.
- `POST /api/attempts/grade` (guest): body `{ testSlug, lang, partD, responses, timeTakenSec, clientAttemptUid }`. Loads full questions server-side, grades, calls `bump_score_bucket`, returns `GradeResult` + solutions (correct_index, explanation, chapter, links) + percentile. **No attempt row.** `no-store`.
- `POST /api/attempts/submit` (auth): same grading, then **one transaction**: insert `test_attempts` `ON CONFLICT (user_id, client_attempt_uid) DO NOTHING RETURNING id`. Only when a row was inserted: update `user_chapter_stats` and bump the histogram. Returns the same payload + `attemptId`.
- `POST /api/attempts/sync` (auth): body is the guest's stored attempt + `submittedAt`. Re-grade server-side, insert with the same conflict rule, **no histogram bump** (the guest `/grade` call already counted it), clamp `submittedAt` to ≤ now. Returns `{ synced, attemptId }`; `synced: false` (already existed) is a success.
- `GET /api/attempts/[id]` (auth, owner only): re-grades from stored `responses_json`, returns result + solutions.
- `GET /api/dashboard/summary`: last 30 attempts, per-test best score, chapter stats.
- `POST /api/bookmarks` (upsert `{questionId, note?}`) and `DELETE /api/bookmarks`: verify the question exists and is published.
- `PATCH /api/profile`: allow-list `display_name, state, category, target_exam_slug, preferred_lang, part_d_choice`. Never `role`.
- `POST /api/typing/score`: auth; validate `wpm <= 250`, `accuracy 0..100`, sane `duration_sec`.
- Daily quiz: `GET /api/daily-quiz` (today's 3 questions, stripped, cached until midnight IST), `POST /api/daily-quiz/check` (correct option + explanation for one question, public), `POST /api/daily-quiz/record` (auth, saves `user_daily_quiz_attempts`).
- `gradeAndBuild()` in `src/server/attempts.ts` is shared by grade, submit, sync and `[id]`.

**Tests**
- Unit: `tests/unit/paper-payload.test.ts` deep-scans the serialized payload; it must not contain `correct_index` or `explanation` anywhere. Same for `/api/daily-quiz`.
- Integration (`tests/integration/*.test.ts`): needs `TEST_DATABASE_URL` (throwaway Postgres, e.g. `docker run postgres:16`); otherwise **skip with a clear message**. Cover: sync idempotency (twice → one row, stats counted once), submit idempotency, `/grade` never writes `test_attempts`.

**Verify**
```bash
npm run typecheck && npm run lint && npm run test && npm run test:integration
```

---

## STEP 7: CBT page, ported from `design/attempt-cbt.html`  **[PLAN FIRST]**
**Prereqs:** Steps 1, 1B, 4, 6. Spec: `FEATURE_PARITY.md` section 5. Route: `/[examSlug]/mock-test/[setSlug]/` and `/[examSlug]/previous-year-question-papers/[paperSlug]/`. `noindex`, no ads.
Commit after 7a and again after 7b.

**7a: logic, store, Stage 1 (instructions)**
- `src/lib/cbt.ts` (pure): `paletteState(entry, visited)` → `not_visited | not_answered | answered | marked | answered_marked`; `remainingSeconds(startedAtMs, durationSec, nowMs)`; section/palette counters. Tests in `tests/unit/cbt.test.ts`.
- `src/store/useCbtStore.ts` (zustand + `persist`, key `omt:attempt:<testSlug>`). State: `clientAttemptUid` (`crypto.randomUUID()` at start), stage, lang, partD, currentIndex, responses, visited, `startedAt`, `paperHash`, `submitting`. Wrap storage in try/catch.
- **The timer is derived** from `startedAt + duration − now`, never a decrementing counter (refresh and background tabs stay correct). Auto-submit at 0.
- Fetch the paper with react-query. On resume, if the paper hash changed, warn and offer a restart.
- Port Stage 1 exactly: top bar with "← Back to {Exam} Hub", 4 summary tiles, pattern + syllabus table, 5-symbol palette legend, default language choice, **agree checkbox gating the Start button**. Sections and topics come from the paper payload.

**7b: Stage 2 (live runner)**
- Port the runner markup: header (Syllabus & Info modal, EN/हिं switcher, Time Left with amber → rose at ≤ 02:00, mobile Palette button), section tabs, sub-header (Question No. X of N, section badge, per-question time, marks chip), 4 options with the mockup's selected styling, bottom action bar (Mark for Review & Next, Clear Response, Previous, Save & Next), right sidebar (candidate strip, live counts, palette grid, Submit Test), mobile drawer, submit confirmation modal, syllabus modal.
- Candidate strip shows "Guest Aspirant / Auto-Save Active", or the signed-in name.
- Questions filtered by chosen `part_d_variant`. EN/हिंदी toggle keeps the current position.
- Per-question timer accumulates into `ResponseEntry.t` (clamp each add).
- Submit: signed-in → `/api/attempts/submit`; guest → `/api/attempts/grade`. Save the result to `localStorage` (`omt:result:<testSlug>`). For guests also save the raw attempt to `omt:unsynced` (survives the OAuth redirect). Block double submit. On network failure keep the attempt and offer Retry; never lose answers. Then navigate to `/result/<testSlug>/`.
- Stage 3 of the mockup is **not** built here; the result page replaces it.
- A11y: options are a radio group, 44px targets, `aria-live` timer announcements only at 10 / 5 / 1 minute.
- Un-skip the attempt page's parity + visual tests (Stage 1 screenshot, Stage 2 screenshot using `tests/fixtures/attempt.json`).

**Verify**
```bash
npm run test && npm run typecheck && npm run lint && npm run build && npm run parity -- attempt && npm run visual -- attempt
```

---

## STEP 8: Result page core, ported from `design/result.html`
**Prereqs:** Steps 1B, 4, 5, 6, 7. Spec: `FEATURE_PARITY.md` section 6. Route: `/result/[testSlug]/`, `noindex`. Optional `?attempt=<id>` loads a saved attempt via `GET /api/attempts/[id]`.

**Build**
- Data: `omt:result:<testSlug>` for the just-finished attempt, else `?attempt=`. If neither exists, a friendly empty state linking to the test.
- Port the page chrome: sticky nav with the **live EN / हिंदी UI toggle** (re-translates the page from `i18n.ts`), Sign In / avatar, mobile drawer; breadcrumb + print strip; hero with navy stripe, "Loaded from saved attempt" pill, attempt timestamp; print styles.
- Hero actions: PNG download + Customize buttons (wired in Step 9), score-band YouTube CTA (`scoreBand()`), Part D switcher, plus the carried-over **Re-Attempt Test** and **More {Exam} Tests →**.
- 5 KPI cards exactly as in the mockup (score ring, accuracy with tag, breakdown, time with avg sec/q, UR cutoff meter with percentile pill; **hide the pill when percentile is `null`**).
- `<GuestSyncBanner />`: shown when `omt:unsynced` exists. Guest sees "Sign in with Google to save this result" (login with `next=/result/<slug>/`). After returning signed in, call `/api/attempts/sync` automatically, clear `omt:unsynced`, toast success; on failure keep the flag and offer Retry.
- Social loop (4 cards + 2 pills + collapsible UTM inspector), config-driven from `src/config/social.ts`. WhatsApp challenge: `https://wa.me/?text=` with score and URL, encoded. Facebook card has **Copy caption**.
- `src/lib/utm.ts`: `buildUtm(url, { source, medium, campaign, content })`, pure, unit-tested (existing query, hash, encoding). UTM links point at the canonical test path.
- AdSense slot #1 via `ClsSafeAdSlot`.
- **Not shipped:** the 3-profile demo switcher, hard-coded `PROFILES`.
- Un-skip result parity + visual tests for the top half (hero, KPIs, social loop) using `tests/fixtures/result.json` (`PROFILES.balanced`).

**Verify**
```bash
npm run test && npm run typecheck && npm run lint && npm run build && npm run parity -- result && npm run visual -- result
```

---

## STEP 9: Result analysis, exports, scorecard PNG, review
**Prereqs:** Step 8.

**Build**
- Chapter-wise section: export buttons, Part A–D tabs (Part D label follows the variant), status pills, live search, sortable headers with indicators, right/wrong/skip bars, per-row YouTube timestamp link + practice link, GRAND TOTAL / FILTERED TOTAL rows, row-count note. `buildYoutubeLink(url, seconds)` handles URLs with or without `?` and appends `&t=<sec>s` (unit-test it).
- Top 3 Strongest / Weakest from the Step 4 functions; Practice → buttons on weak rows.
- **Weakest-chapter diagnostic banner** and **Continue Your Streak** 4-card grid (card 2 adapts to the weakest subject); AdSense slot #2. Chapter PYQ links go to `/{exam}/previous-year-question-papers/chapter/{chapterSlug}/`.
- CSV export with CSV escaping **and formula-injection protection** (prefix cells starting with `= + - @` with `'`). "Clean HTML" export = the print stylesheet.
- **Customize scorecard modal** + 1080×1080 Canvas PNG: name / state / category inputs (auto-filled from `profiles` when signed in, editable for guests), live preview, download via `canvas.toBlob`. Wait for `document.fonts.ready`; no cross-origin images (avoids a tainted canvas); Devanagari must render. Reuse the mockup's `roundRect` helper logic. Toast container.
- Bilingual question review: All / Right / Wrong / Skipped chips with counts, your answer vs correct, explanation in the current language (collapsed by default for 80 questions), per-question 45 s YouTube Short + Facebook doubt pills from `links_json`, bookmark button (signed-in; guests get a sign-in nudge).
- 4-column SEO silo footer (from `src/config/exams.ts`).
- Un-skip the lower-half parity + visual tests.

**Verify**
```bash
npm run test && npm run typecheck && npm run lint && npm run build && npm run parity -- result && npm run visual -- result
```

---

## STEP 10: Protected dashboard (`/dashboard/*`)  (no mockup)
**Prereqs:** Steps 5, 6, 8. All pages `noindex`; user data is read with the RLS-protected Supabase server client. Reuse the result page's nav, tokens and card styles. Log in `DEVIATIONS.md` as "no mockup".

**Build**
- `/dashboard/`: overview cards + score-trend chart as a small inline SVG (no chart library), recent attempts that open `/result/<slug>/?attempt=<id>`, re-attempt comparison (delta vs previous attempt of the same test).
- `/dashboard/weak-chapters/`: all-time chapters from `user_chapter_stats`, weak-penalty order, ignoring chapters with fewer than 5 attempted questions.
- `/dashboard/bookmarks/`: bookmarked questions with an editable note (max 500 chars).
- `/dashboard/settings/`: Name, State, Category, Target Exam, Preferred Language, Part D via `PATCH /api/profile`. Include a "Delete my account and data" button (server route using the admin client; cascades remove rows).
- Unauthenticated access redirects to `/login/?next=…`.

**Verify**
```bash
npm run typecheck && npm run lint && npm run build
```

---

## STEP 11: Exam hub port, list pages, SEO, legal
**Prereqs:** Steps 1B, 2, 6. Spec: `FEATURE_PARITY.md` sections 1 and 4. Mockup: `design/exam-hub.html`.

**Build**
- `/[examSlug]/` ported from the hub mockup (header, hero band with Quick Launch, 2×2 card grid, exam-pattern table from `exam_sections`, SEO silo footer). Rows = newest 5 published tests per box; counts and "Free" badges from the DB. ISR (`revalidate = 3600`, `dynamicParams = true`); unknown slug → 404. `BreadcrumbList` JSON-LD, metadata, canonical.
- List pages (no mockup; reuse the hub card/row components): `/[examSlug]/mock-test/` and `/[examSlug]/previous-year-question-papers/` with a `#subject-wise` section each; `/mock-tests/` and `/previous-year-question-papers/` (all exams, grouped by category); `/[examSlug]/previous-year-question-papers/chapter/[chapterSlug]/`.
- `src/app/sitemap.ts` (hubs, list pages, published tests as links only, result/CBT pages excluded) and `src/app/robots.ts` (disallow `/dashboard/`, `/login/`, `/api/`; **not** the CBT or result paths). `public/ads.txt` with a clearly marked placeholder publisher ID for me to fill.
- Legal pages (AdSense needs them): `/about/`, `/contact/`, `/privacy-policy/`, `/terms/`, `/disclaimer/` (state we are not affiliated with SSC, RRB or any exam body). Use the hub's header and footer.
- Social short links as redirects: `/telegram/`, `/youtube/`, `/whatsapp/`, `/facebook/` → 302 to `src/config/social.ts` URLs with UTM.
- `not-found.tsx`, `error.tsx`, `loading.tsx` for the main route groups.
- Un-skip hub parity + visual tests (fixture: the hub mockup's lists).

**Verify**
```bash
npm run typecheck && npm run lint && npm run build && npm run parity -- exam-hub && npm run visual -- exam-hub
```

---

## STEP 12: Home page port, Daily Quiz and Typing pages
**Prereqs:** Steps 4, 6, 11. Spec: `FEATURE_PARITY.md` sections 3 and 7. Mockup: `design/home.html`.

**Build**
- `/` ported section by section from the home mockup (checklist in `FEATURE_PARITY.md` section 3): head metadata + both JSON-LD blocks, glassmorphic navbar, dark hero with the interactive 3-question preview, weekly countdown, exam explorer with synced search and category pills, ad slots, bento grid, daily-quiz and typing widgets, community cards, FAQ accordion, dark footer, Ctrl+K command palette.
- Hero preview content from `src/config/hero-preview.ts` (the mockup's `HERO_QUESTIONS`, static by design). Weekly countdown: next Sunday 21:00 IST. Support `/?q=` for the `SearchAction`.
- Command palette: write it yourself with proper combobox ARIA (no new library); filter on name, subtitle, category label, keywords from `src/config/exams.ts`; arrow keys, Enter, Esc.
- Daily-quiz widget uses `GET /api/daily-quiz` and `POST /api/daily-quiz/check`; signed-in users also call `/record`. WhatsApp share on the result view.
- Typing widget: 30 s, per-character styling, `typingResult()` for metrics, finishes on completion or timeout, saves WPM via `/api/typing/score` when signed in; works fully as a guest.
- `/daily-quiz/` and `/typing-tool/` standalone pages reuse these widgets (no mockup; log it).
- **Not shipped:** the preview navigation toast.
- Un-skip home parity + visual tests (above-the-fold at both viewports; fixture `home.json`).

**Verify**
```bash
npm run test && npm run typecheck && npm run lint && npm run build && npm run parity -- home && npm run visual -- home
```

---

## STEP 13: Integration + E2E + production readiness
**Prereqs:** Steps 1 to 12.

**Build**
- Complete the integration tests from Step 6.
- Playwright (`tests/e2e/`):
  - `guest-cbt-flow.spec.ts`: hub → set URL → agree + start → answer, mark, clear → reload mid-test (state resumes) → submit → result loads, and no login prompt appears at any point.
  - `guest-to-google-sync.spec.ts`: Google OAuth can't be automated. Use a **dedicated test Supabase project** with email/password enabled, create a user via the admin API, sign in with password, verify the unsynced attempt syncs once and repeating creates no duplicate. Never enable password auth on production.
- Finish `docs/DEPLOY.md`: env vars, Supabase setup, R2 bucket + public domain, **Cloudflare rate-limiting rules** for `/api/attempts/*`, `/api/daily-quiz/check`, `/api/typing/score`, a caching rule for `/api/mocks/*/paper`, AdSense setup, and a backup note (free Supabase has no automatic backups, so schedule a `pg_dump`).
- Run all parity and visual tests un-skipped; review `design/diffs/`; summarize every entry in `DEVIATIONS.md` for me.

**Pre-commit checklist (all must be true)**
- [ ] `npm run parity` passes for all 4 mockup pages (only the ignore-list items missing).
- [ ] `npm run visual` ≤ 2% pixel difference at 1440×900 and 390×844 for each ported page.
- [ ] Every item in `FEATURE_PARITY.md` sections 3 to 6 is checked off, or listed in `DEVIATIONS.md` with a reason.
- [ ] Paper payload and daily-quiz tests pass; no `correct_index` / `explanation` in public payloads.
- [ ] `questions`, `mock_test_questions`, `daily_quizzes` have no RLS policies (SQL check from Step 2).
- [ ] `grep -rn "SUPABASE_SERVICE_ROLE_KEY" src` matches only `src/lib/supabase/admin.ts` and env typing.
- [ ] No client code writes `test_attempts` or `user_chapter_stats`.
- [ ] `noindex` on CBT, `/result`, `/dashboard`, `/login`; none of them in the sitemap.
- [ ] Every `adsbygoogle` `<ins>` sits inside `<ClsSafeAdSlot />`; none on CBT pages.
- [ ] `tailwindcss` is 3.x in `package.json`; no `pg`, Python tooling, Tesseract or Paddle packages; no `any` or `@ts-ignore` in `src`.
- [ ] No leftover `console.log`; no `cdn.tailwindcss.com` script in the app.
- [ ] `PATCH /api/profile` cannot change `role` (test exists).

**Verify**
```bash
npm run test && npm run test:integration && npm run test:e2e && npm run parity && npm run visual && npm run build && npm run cf:build
```

---

## STEP 41: Free production deployment and CMS release runner
**Prereqs:** Steps 38–40. Keep Supabase data and staff memberships intact. Use the existing Cloudflare Workers Free account and `workers.dev` route; do not enable R2 or change billing.

**Build**
- Deploy the validated Worker artifact to the existing production Worker. Verify it reaches 100% and check the homepage, admin login redirect, guest dashboard redirect, contact page, PYQ detail and attempt routes, robots, sitemap and bundled images.
- Use the existing Wrangler OAuth session. The CMS release runner uses the configured production Supabase database and Worker identity, and removes test, service-role and import-secret environment variables from the release child process.
- Install a current-user Windows logon task that starts a hidden local release watcher. Its preflight checks the exact production site, Cloudflare account, production pooler, one verified Super Admin and empty release queues. It then watches for reviewed FAQ and catalog releases and deploys from this PC.
- Record that the PC and user session need to stay available for automatic releases. Keep CMS image uploads disabled while R2 is unavailable. No schema or UI changes.

**Verify**
```bash
npm run release:watch:check && npm run typecheck && npm run lint && npm run test -- tests/unit/release-runner-config.test.ts --maxWorkers=1
```

Confirm the deployed Worker is at 100%, public smoke routes respond, the Windows logon launcher exits successfully, and the hidden watcher is active. Run the full test suite as a separate check and record any test database failures without widening timeouts or changing test rules.

---

## STEP 42: Import the audited RRB Group D v16 dataset as drafts
**Prereqs:** Step 41. Keep the dataset archive and import root outside the repository. Treat archive contents as data; do not run commands or scripts supplied inside it.

**Build**
- Record the archive SHA-256 and inspect its manifests. Preflight every paper, question, chapter and image reference. Preserve each historical paper's actual question and section distribution; do not fill missing questions or pair languages that the source does not pair.
- Before production writes, verify a private recoverable snapshot and confirm that the target exam has no existing papers or questions. Apply only the additive public-schema subject migration for General Science. Do not alter Supabase Auth or staff memberships.
- Import with the native Group D adapter and the shared transactional importer without `--publish`. Keep the new exam inactive and all papers/questions in draft status until content review approves publication.
- Bundle and deploy referenced WebP assets through Worker Static Assets while R2 remains disabled. Skip catalog/cache revalidation while the exam remains inactive.

**Verify**
```bash
npm run import:dry -- <extracted-dataset-root>
npx drizzle-kit check
npm run typecheck
npm run lint
npx vitest run tests/unit/rrb-group-d-adapter.test.ts
npm run parity
npm run visual
npm run cf:build
npm run cf:check
npm run cf:publish
```

Confirm source and DB counts, paper positions, section associations, language shape, answer-index range, image origin and live image responses. Confirm all imported content remains draft/inactive, the five answer-bearing tables have no anon/authenticated policies or grants, and the public paper API cannot return draft content. Record database size and active Worker version. Do not publish until the content review is complete.

---

## STEP 43: Direct Super Admin publication of RRB Group D v16
**Prereqs:** Step 42. The owner delegated the release path after being told no separate Reviewer is assigned. Use the existing Super Admin `direct` Catalog action for exam activation; record that the dataset was owner-released without a separate Reviewer approval.

**Build**
- Run the production release-runner preflight and verify the exact database, one verified Google Super Admin and empty release queues. Save an outside-repository pre-publish snapshot of the Group D exam/paper/question states.
- Publish the already audited source transactionally with `npm run import -- <extracted-dataset-root> --publish --activate-group-d`. The guarded flag is valid only for the complete v16 collection, verifies the single Google Super Admin, seeds initial paper-version snapshots, records the CMS `save` + Super Admin `direct` catalog events, and activates only the `rrb-group-d` exam in the same transaction. Do not alter Auth or staff memberships.
- Let the existing release watcher build and deploy the catalog after the queued `direct` event. Once the Worker endpoint is live, invalidate the catalog once, then revalidate each Group D paper cache key separately. This stays within the Cloudflare Free KV daily write/delete allowances.
- If the database transaction already committed but cache revalidation needs a retry, use `npm run import -- <extracted-dataset-root> --revalidate-only`; this performs source preflight and cache calls without another database write.

**Verify**
```bash
npm run release:watch:check
npm run typecheck
npm run lint
npx drizzle-kit check
```

Confirm all 477 papers and 45,660 questions are published, the exam is active, 477 initial paper versions exist, the activation event is logged as `direct`, and no FAQ/catalog release remains queued or failed. Check public paper APIs return answer-free `PublicQuestion` payloads, the Group D hub/PYQ/CBT pages return 200, the Worker is at 100%, and all 2,968 bundled images remain available. Record that a separate Reviewer approval was bypassed under the owner's delegated direct-release instruction.
