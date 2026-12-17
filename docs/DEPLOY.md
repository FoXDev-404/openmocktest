# Production Deployment Guide

Deployment and operations reference for **OpenMockTest.com** on **Next.js 15 + OpenNext (`@opennextjs/cloudflare`) + Cloudflare Workers + Supabase Postgres/Auth**.

---

## 1. Environment Variables (`.env.example`)

Copy `.env.example` to `.env` (or `.env.local`) for local development and set `NEXT_PUBLIC_*` variables in your CI/build environment before running `npm run cf:build`. Never commit secrets to git and never print secret values in CI logs.

### Production / Build / Runtime Variables

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Build + Server + Client | Canonical site origin (`https://openmocktest.com` in production, or `https://openmocktest.rajpal010304.workers.dev` on staging). Used for metadata, canonicals, `sitemap.xml`, `robots.txt`, WhatsApp share URLs, and post-import `/api/admin/revalidate/` calls. |
| `NEXT_PUBLIC_SUPABASE_URL` | Build + Server + Client | Production Supabase project URL (`https://<prod-ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Build + Server + Client | Production Supabase public `anon` key paired with `NEXT_PUBLIC_SUPABASE_URL`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Secret only | Production Supabase service-role key. Referenced **only** in `src/lib/supabase/admin.ts` (`import 'server-only'`) for `DELETE /api/profile/` (`auth.admin.deleteUser`). Store as a Cloudflare Worker secret. |
| `DATABASE_URL` | Server / CLI Secret | Supavisor transaction pooler URL (`port 6543`, used with `postgres.js` `prepare: false, max: 1`). Required for Drizzle migrations, `npm run import`, and local Next.js runs; Workers runtime prefers the `HYPERDRIVE` binding when present (`src/db/index.ts`). |
| `ADMIN_IMPORT_SECRET` | Server / CLI Secret | Shared secret validated in constant time (`x-admin-secret`) by `POST /api/admin/revalidate/`. Store as a Cloudflare Worker secret. |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Build + Client | Google AdSense publisher ID (`ca-pub-...`). When unset, AdSense `<Script>` is omitted and Home/Result render CLS-safe placeholders. |
| `NEXT_PUBLIC_HUB_AD_SLOT_1` | Build + Client | AdSense slot ID for leaderboard #1 on `/rrb-ntpc/`. |
| `NEXT_PUBLIC_HUB_AD_SLOT_2` | Build + Client | AdSense slot ID for leaderboard #2 on `/rrb-ntpc/`. |
| `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` | Build + Server + CLI | Public HTTPS origin hosting question diagrams (currently `https://openmocktest.rajpal010304.workers.dev` for temporary in-repo `public/images/` assets until Cloudflare R2 billing is enabled). Configures `next.config.ts` `images.remotePatterns` and `validateDataset` image host checks. |

Optional local Worker dev variable:
- `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE`: When set during `next dev`, `next.config.ts` calls `initOpenNextCloudflareForDev()` to emulate Cloudflare Hyperdrive bindings locally.

### Test-Only Variables (CI / Local Tests Only)

> [!CAUTION]
> **Never** deploy `TEST_*` variables to Cloudflare Workers, and **never** point `TEST_*` variables at the production Supabase project or production database.

| Variable | Scope | Purpose |
|---|---|---|
| `TEST_DATABASE_URL` | Vitest / Playwright only | Throwaway Postgres connection string for `tests/integration/attempts.test.ts` and `tests/e2e/guest-to-google-sync.spec.ts`. |
| `TEST_SUPABASE_URL` | Playwright E2E only | Dedicated test Supabase project URL (`foxdev.404` / `https://tiouvvaipovjjjqyzhjv.supabase.co`). |
| `TEST_SUPABASE_ANON_KEY` | Playwright E2E only | Anon key for the dedicated test Supabase project. |
| `TEST_SUPABASE_SERVICE_ROLE_KEY` | Playwright E2E only | Service-role key for the dedicated test Supabase project (creates/deletes ephemeral test users in `guest-to-google-sync.spec.ts`). |

---

## 2. Supabase Setup

### Production Auth (Google OAuth PKCE Only)

> [!IMPORTANT]
> **Never enable password auth on production.** Production users authenticate exclusively via Google OAuth (PKCE), and all mock tests, PYQs, daily quizzes, and typing tests remain 100% guest-accessible with zero login or OTP.

1. **Google Cloud Console:** Configure the OAuth consent screen and create a **Web application** OAuth client.
   - Authorized JavaScript origins:
     - `http://localhost:3000`
     - `https://openmocktest.rajpal010304.workers.dev`
     - `https://openmocktest.com`
   - Authorized redirect URI: `https://<prod-project-ref>.supabase.co/auth/v1/callback` (or `http://127.0.0.1:54321/auth/v1/callback` for local Supabase Auth). See the [Supabase Google provider guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).
2. **Supabase Authentication → Providers:**
   - Enable **Google** and enter the Google Client ID and Client Secret.
   - Ensure **Email / Password** sign-in stays **disabled** on production.
3. **Supabase Authentication → URL Configuration:**
   - **Site URL:** `https://openmocktest.com` (set to `https://openmocktest.rajpal010304.workers.dev` while staging before custom domain cutover).
   - **Redirect URLs:**
     - `http://localhost:3000/auth/callback/**`
     - `https://openmocktest.rajpal010304.workers.dev/auth/callback/**`
     - `https://openmocktest.com/auth/callback/**`
   - The `/**` wildcard covers both the `?next=` return path and Supabase's PKCE `sb_flow_id` query parameter. Keep `localhost` vs `127.0.0.1` consistent in local dev so the PKCE code-verifier cookie is sent back to `/auth/callback/`. See [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).
4. **Post-deploy Auth Smoke Test:** Visit `/dashboard/` as a guest, confirm redirect to `/login/?next=%2Fdashboard%2F`, sign in with Google, verify return to `/dashboard/` and persistence across reload, and verify cancelled sign-in shows the retry prompt while the guest link returns to `/`.

### Dedicated Test Supabase Project (`foxdev.404` / `tiouvvaipovjjjqyzhjv`)

Headless Playwright cannot automate interactive Google OAuth consent screens. `tests/e2e/guest-to-google-sync.spec.ts` therefore targets the dedicated throwaway Supabase project **`foxdev.404`** (`tiouvvaipovjjjqyzhjv`, `https://tiouvvaipovjjjqyzhjv.supabase.co`):
1. Enable **Email** provider (with password sign-in) **only** on `tiouvvaipovjjjqyzhjv`.
2. Apply `0001_init.sql` and `0002_ntpc_language_and_precision.sql` to `TEST_DATABASE_URL`.
3. Set `TEST_DATABASE_URL`, `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, and `TEST_SUPABASE_SERVICE_ROLE_KEY` in `.env` (or CI secrets).
4. The E2E spec explicitly asserts `TEST_SUPABASE_URL !== NEXT_PUBLIC_SUPABASE_URL` and `TEST_DATABASE_URL !== DATABASE_URL` before creating a confirmed test user via `admin.createUser({ email_confirm: true })`, signing in with `signInWithPassword`, verifying single-shot `omt:unsynced` cloud sync, and cleaning up all test records/users afterwards.

### Database Migrations & Exact RLS / Policy Verification

Apply the schema migrations in order using `DATABASE_URL` (`npx drizzle-kit migrate` or the Supabase SQL Editor):
1. `src/db/migrations/0001_init.sql` (15 tables, `private.handle_new_user()` signup trigger, `public.bump_score_bucket()`, `REVOKE ALL` + RLS policies)
2. `src/db/migrations/0002_ntpc_language_and_precision.sql` (`mock_tests.language`, nullable translations, `numeric(12, 10)` negative marking precision)

Run these exact verification queries in the Supabase SQL Editor after migrating and confirm every assertion passes:

```sql
-- 1. Confirm RLS is enabled on ALL 15 tables in public (every row must show true):
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by 1;

-- Cross-check via pg_tables (all 15 rows must have rowsecurity = true):
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by 1;
```

```sql
-- 2. Confirm exact RLS policies (expect 11 SELECT policies total; ZERO rows for
--    questions, mock_test_questions, daily_quizzes, and score_histogram):
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by 1, 2;

-- Explicit zero-policy assertion for secret/server-only tables (must return 0 rows):
select tablename, policyname, roles, cmd
from pg_policies
where schemaname = 'public'
  and tablename in ('questions', 'mock_test_questions', 'daily_quizzes', 'score_histogram');
```

Expected policy matrix (11 policies, all `cmd = 'SELECT'`):
- Public catalog (`anon, authenticated`): `exams` (`is_active`), `exam_sections` (`true`), `chapters` (`true`), `mock_tests` (`is_published`), `typing_passages` (`true`).
- User own-row reads (`authenticated`): `profiles` (`id = (select auth.uid())`), `test_attempts`, `user_chapter_stats`, `user_bookmarks`, `user_typing_scores`, `user_daily_quiz_attempts` (`user_id = (select auth.uid())`).
- Zero `anon` / `authenticated` policies or table grants on `questions`, `mock_test_questions`, `daily_quizzes`, and `score_histogram`.

```sql
-- 3. Confirm anon/authenticated have NO INSERT/UPDATE/DELETE grants anywhere in public
--    and NO grants at all on questions, mock_test_questions, daily_quizzes, score_histogram:
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
```

---

## 3. Image Hosting & Dataset Import

### Current Temporary Setup (In-Repo `public/images/` Until R2 Billing Is Enabled)

Cloudflare R2 currently returns API error `10042` (*"Please enable R2 through the Cloudflare Dashboard"*) on the deployment account. Until R2 billing is enabled:
- The **12 referenced PNG diagrams** across the 48 CEN 06/2025 RRB NTPC papers and the **12 diagrams** across the SSC CGL Tier 1 2025 shifts are mirrored from the enriched datasets into `public/images/<folder>/qNNN.png` and served by Worker `ASSETS`.
- Leave `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` unset to store same-origin `/images/` URLs for bundled diagrams. When it is set, the importer resolves the same keys against that HTTPS origin.

### Target Production Cloudflare R2 Setup (Once Billing Is Enabled)

1. Enable R2 in the Cloudflare Dashboard and create two buckets:
   - `openmocktest-images` (publicly readable question diagrams)
   - `openmocktest-cache` (Next.js incremental cache for OpenNext)
2. Attach a public custom domain (e.g., `https://img.openmocktest.com`) to `openmocktest-images`.
3. Upload the referenced PNG assets preserving the `images/<folder>/qNNN.png` key structure, with `Cache-Control: public, max-age=31536000, immutable`.
4. Enable the R2 incremental cache binding in `wrangler.jsonc` (currently commented out at lines 29–32):
   ```jsonc
   "r2_buckets": [
     { "binding": "NEXT_INC_CACHE_R2_BUCKET", "bucket_name": "openmocktest-cache" }
   ]
   ```
5. Update `NEXT_PUBLIC_R2_PUBLIC_BASE_URL=https://img.openmocktest.com` (build + import env), remove the temporary `public/images/` directory from the repo, rebuild (`npm run cf:build`), and redeploy.

### Dataset Import (`npm run import`)

Ensure `0001_init.sql` and `0002_ntpc_language_and_precision.sql` are applied, the `rrb-ntpc` row exists in `exams`, and `DATABASE_URL` is set. The default input is `data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean`. Only the files under `papers/English/` and `papers/Hindi/` are used as import inputs.

```bash
# 1. Preflight check (validates 48 papers, 4,800 questions, 12 diagrams)
npm run import:dry -- --replace-ntpc

# 2. Import as drafts first to inspect chapters before going live
npm run import
```

> [!WARNING]
> **Review before `--publish`:**
> - `adaptNtpcPaper` (`src/lib/dataset-adapter.ts`) generates `chapters.name_en` and `chapters.name_hi` as title-cased source slugs (`titleFromSlug`), not translated Hindi. Review and translate chapter labels in the `chapters` table before publishing.
> - The reviewed CEN 06/2025 practice edition records 1,632 edits and 4 same-topic replacements and is a practice edition, not an official answer key.
> - Seed at least 3 published questions per IST day in `daily_quizzes` and an English passage in `typing_passages` so `/daily-quiz/`, `/typing-tool/`, and home practice widgets have live data at launch.

### Daily Quiz schedule

`daily_quizzes` needs one row per IST day with three ordered question IDs (GK, Reasoning, Maths). After the NTPC papers are published, schedule fresh bilingual days from existing reviewed paper questions:

```bash
# Preview the next 30 days from the day after the latest quiz (no writes)
npm run quiz:schedule
npm run quiz:schedule -- --days 60

# Insert the questions and daily_quizzes rows in one transaction
npm run quiz:schedule -- --apply --days 30

# Backfill or extend a specific range; already-scheduled dates are skipped
npm run quiz:schedule -- --from 2026-12-26 --days 30 --apply
```

The script pairs each published `pyq_shift` English row (`…-en-qNNN`) with its Hindi counterpart (`…-hi-qNNN`) only when the chapter, correct-answer index, four options and both explanations exist and no image, passage, or HTML/entity markup is present. Each selected pair becomes one merged bilingual `questions` row (`daily-quiz-<pair key>`) used by exactly one quiz date; the source rows are untouched. The latest scheduled quiz date sets the default start, and reruns skip dates already present. The expected answer-key/dataset audit (`audit-ntpc.mjs`) only inspects dataset JSON, so these unlinked daily rows do not affect it. `GET /api/daily-quiz/` caches today's payload in KV until midnight IST; no cache warm-up is needed for future dates.

For an existing deployment, check that the 12 retained keys are available on the configured asset host. Publish the replacement and refresh paper entries before deploying the Worker build that drops the old images.

```bash
npm run import -- --publish --replace-ntpc
```

`--replace-ntpc` verifies the complete collection, updates retained IDs and paper memberships in a single transaction, and removes obsolete rows in the NTPC 2026 shift namespace. Saved attempts, bookmarks, other paper links and daily quizzes protect referenced rows. The transaction rolls back if an obsolete row still has a protected reference. With `NEXT_PUBLIC_SITE_URL` and `ADMIN_IMPORT_SECRET` set, the importer refreshes the KV values for updated papers and deletes the keys for retired papers. A cache failure reports the affected slugs after the database transaction commits. Verify the refreshed payloads before deploying the new asset manifest. For a separate image bucket, remove only the superseded keys in that collection after the payloads are refreshed.

The Undergraduate CBT-1 collection is additive. CEN 06/2024 has 57 English/Hindi shift pairs dated 2025, 11,400 questions, and no image assets. Publish it through the shared RRB NTPC catalog with its own `undergraduate-2025-…` URLs.

```bash
npm run import:dry -- data/RRB-NTPC-UG-CBT1-CEN-06-2024-Clean
npm run import -- data/RRB-NTPC-UG-CBT1-CEN-06-2024-Clean --publish
```

The extra Undergraduate PYQs filter appears on the RRB NTPC hub when the catalog includes published UG papers. The normal import updates UG paper keys. `--replace-ntpc` remains reserved for the Graduate 2026 collection.

### SSC CGL Tier 1 2025 import (`npm run import:ssc-cgl`)

The SSC CGL dataset lives at `data/SSC-CGL-Tier1-2025-OpenMockTest-Enriched-v9-FINAL/` (92 JSON papers = 46 English/Hindi shift pairs, 9,092 single-language question rows, 12 diagram PNGs). It is additive and idempotent:

```bash
# Preflight only (no DB writes)
npm run import:ssc-cgl -- --dry-run

# Apply to the database, refresh 92 paper KV entries and invalidate catalog caches
npm run import:ssc-cgl -- --apply

# Local/disposable databases: skip the live Worker revalidation loop
npm run import:ssc-cgl -- --apply --skip-revalidate
```

The importer upserts the `ssc-cgl` exam row (sort order after the current maximum), its four `exam_sections` (A reasoning, B gk, C maths, D english, 25 questions each), inserts only missing chapters from the 63-slug metadata list (existing chapter rows are never overwritten), upserts `mock_tests` by source slug (`ssc-cgl-YYYY-MM-DD-shift-N-(en|hi)`), upserts `questions` by `external_id`, and replaces `mock_test_questions` with sequential positions. Seven source shifts are incomplete (96, 88, 75, 99, 96, 98, 94 questions) and keep their actual counts; non-contiguous source question numbers are renumbered for display. The 12 diagrams are copied to `public/images/ssc-cgl-*/` and served by Worker `ASSETS` until R2 is enabled.

Catalog invalidation uses `catalogKvKeysToInvalidate` (`src/lib/cache-keys.ts`), covering `practice:v1-v3`, `exam-counts:v1-v3`, `catalog:v1-v3:<slug>`, `chapters:v1-v2:<slug>`, and the shared `rrb-ntpc` base slug. After deploying a Worker with this invalidation to an existing deployment whose previous Worker only cleared v1/v2 keys, run one authenticated `POST /api/admin/revalidate/` with `{"tags":["catalog","mock:ssc-cgl-2025-09-12-shift-1-en"]}` (or any valid published SSC CGL slug) to clear stale v3 catalog entries.

---

## 4. Cloudflare Workers, Hyperdrive & Zone Rules

### NTPC Chapter Practice

After publishing the reviewed NTPC shift papers and verifying the chapter labels, run `npx tsx data/scripts/publish-ntpc-chapter-drills.ts` to preview drill and question counts for the selected `DATABASE_URL`. The `--apply` flag publishes the chapter drills in one transaction. It reuses question IDs and leaves existing attempts, published drills and shift papers intact. Revalidate the catalog after publication and check both languages at `/rrb-ntpc/previous-year-question-papers/chapter/ratio-and-proportion/`.

### Hyperdrive & Worker Deploy

The `PUBLIC_PAPERS` KV binding serves public paper payloads for the reviewed NTPC shift collection. The authenticated revalidation endpoint refreshes a paper from Postgres after an import and deletes its KV entry when the paper is unpublished. Paper IDs, question order, grading keys, and private attempt data remain in Postgres. The public endpoint reports `X-Paper-Source: kv` on a KV hit and falls back to the published catalog on a miss.

After deploying the CBT chapter chip, refresh each already-cached NTPC shift paper through the revalidation endpoint. The older entries lack question chapter labels. Refresh entries in place and verify that the paper responses still report `X-Paper-Source: kv` and now include the localized labels. This requires no reimport.

`wrangler.jsonc` already declares the production Hyperdrive binding:
- **Name / Binding:** `HYPERDRIVE` (`openmocktest-postgres`)
- **ID:** `20424d0734754b78b769cdf662cc123c`
- `src/db/index.ts` reads `getCloudflareContext().env.HYPERDRIVE?.connectionString` inside each request and falls back to `process.env.DATABASE_URL` only when running outside Cloudflare Workers.

Deploy sequence:
1. Ensure build-time `NEXT_PUBLIC_*` environment variables (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_R2_PUBLIC_BASE_URL`, and optionally `NEXT_PUBLIC_ADSENSE_CLIENT`, `NEXT_PUBLIC_HUB_AD_SLOT_1`, `NEXT_PUBLIC_HUB_AD_SLOT_2`) are exported.
2. Push Worker runtime secrets (one-time or on rotation):
   ```bash
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put ADMIN_IMPORT_SECRET
   # Optional fallback if running without Hyperdrive:
   npx wrangler secret put DATABASE_URL
   ```
3. Build and deploy:
   ```bash
   npm run cf:build
   npx wrangler deploy --dry-run
   npx wrangler deploy
   ```

### Cloudflare Rate Limiting & Cache Rules (Custom Domain Zone Required)

Because Worker isolates share no in-memory state (`AGENTS.md`), rate limiting and edge API caching are enforced at the Cloudflare zone layer once a custom domain (e.g., `openmocktest.com`) is onboarded to Cloudflare DNS (`workers.dev` subdomains do not expose zone WAF/Cache Rules):

1. **Rate Limiting Rules (Security → WAF → Rate limiting rules):**
   Configure IP-keyed sliding-window rules (`Block` or `Managed Challenge` on excess):
   - **Attempt Grading & Sync (`/api/attempts/*`):**
     - Expression: `(http.request.uri.path wildcard "/api/attempts/*") and (http.request.method eq "POST")`
     - Suggested limit: `20 requests / 1 minute` per IP (covers `/api/attempts/grade/`, `/api/attempts/submit/`, `/api/attempts/sync/`).
   - **Daily Quiz Check (`/api/daily-quiz/check`):**
     - Expression: `(http.request.uri.path eq "/api/daily-quiz/check" or http.request.uri.path eq "/api/daily-quiz/check/") and (http.request.method eq "POST")`
     - Suggested limit: `30 requests / 1 minute` per IP.
   - **Typing Score Write (`/api/typing/score`):**
     - Expression: `(http.request.uri.path eq "/api/typing/score" or http.request.uri.path eq "/api/typing/score/") and (http.request.method eq "POST")`
     - Suggested limit: `15 requests / 1 minute` per IP.
   - *(Optional)* Apply a similar `30 requests / 1 minute` rule to `POST /api/diagnostic/` and `POST /api/daily-quiz/record/`.

2. **Cache Rule (Caching → Cache Rules):**
   - **Public Paper Payload (`/api/mocks/*/paper`):**
     - Expression: `(http.request.uri.path wildcard "/api/mocks/*/paper*") and (http.request.method eq "GET")`
     - Action: **Eligible for cache**, Edge TTL = **Use cache-control header if present** (the route emits `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` and `ETag`), Browser TTL = **Respect origin**.
     - Purge cached paper endpoints via Cloudflare Cache Purge (or trigger `/api/admin/revalidate/` for Next.js tag cache) after updating published papers.

---

## 5. AdSense & SEO Hygiene

1. **Verify `public/ads.txt`:** Uncomment line 2 and replace `pub-XXXXXXXXXXXXXXXX` with your real Google AdSense publisher ID:
   ```text
   google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0
   ```
2. **Environment variables & slot IDs:**
   - Set `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-0000000000000000`.
   - Set `NEXT_PUBLIC_HUB_AD_SLOT_1` and `NEXT_PUBLIC_HUB_AD_SLOT_2` for `/rrb-ntpc/`.
   - Before enabling live AdSense (`NEXT_PUBLIC_ADSENSE_CLIENT`), also replace the placeholder slot IDs in `src/components/home/HomePage.tsx` (`home-top`, `home-bottom`) and `src/components/result/ResultAdSlot.tsx` / `ResultCoreView.tsx` (`1111111111`, `2222222222`) with real AdSense unit IDs.
3. **CLS & policy guards (already enforced in code):**
   - Every `<ins className="adsbygoogle block">` renders inside `<ClsSafeAdSlot />` (`min-h-[100px] my-8`), and `src/app/globals.css` collapses unfilled slots (`ins.adsbygoogle[data-ad-status="unfilled"] { display: none !important; }`).
   - **Zero ad slots** appear on any CBT route (`/[examSlug]/mock-test/[setSlug]/`, `/[examSlug]/previous-year-question-papers/[paperSlug]/`, `/[examSlug]/previous-year-question-papers/chapter/[chapterSlug]/`).
   - CBT, `/result/*`, `/dashboard/*`, and `/login/` routes emit `robots: { index: false, follow: false }`, are excluded from `src/app/sitemap.ts`, and remain crawlable in `src/app/robots.ts` (which disallows `/api/` only) so search engines can read the `noindex` directive.

---

## 6. Database Backups (Supabase Free Plan Note)

> [!WARNING]
> **Supabase Free plan provides no automatic daily backups and no Point-in-Time Recovery (PITR).** Data loss or accidental migration errors on Free tier cannot be rolled back through the Supabase Dashboard.

Set up an automated off-platform `pg_dump` schedule before going live:
1. Obtain the **Direct / Session Postgres connection string** (port `5432`, **not** the port `6543` Supavisor transaction pooler, because `pg_dump` requires session-level features and consistent snapshots). Store it as a CI secret (e.g., `SUPABASE_DIRECT_DATABASE_URL`).
2. Schedule a nightly job (for example, a daily GitHub Actions workflow or cron job) to export a compressed custom-format dump:
   ```bash
   pg_dump \
     --format=custom \
     --no-owner \
     --no-privileges \
     "$SUPABASE_DIRECT_DATABASE_URL" \
     -f "openmocktest-$(date -u +%F).dump"
   ```
3. Store dumps in encrypted private object storage (with 14–30 day retention) and periodically test restoration (`pg_restore`) against `TEST_DATABASE_URL` to confirm integrity.

## Guest grading receipts (migration 0003)

After release approval, back up the database and apply migrations through `src/db/migrations/0003_guest_grade_receipts.sql` before switching Worker versions. An older Worker can run with this additive table in place. The new grade endpoint requires it. Confirm RLS is enabled, no anon or authenticated grants exist, and the server database role can read, insert and delete receipts. Use a disposable database to run the retry tests.

Each guest grade uses the paper UUID and random client attempt UUID to claim a score histogram update atomically. No answers, profile, IP or score are kept in receipts. The next grading calls prune at most 16 records older than 24 hours per request. This is a retry window, not permanent deduplication. Expired receipts can remain during inactivity. Monitor table and index sizes against the database budget. Keep rate limits on the grading endpoint.

Roll back application code first. Leave the additive table intact until no deployed Worker uses it. Removing the table or production data requires a separate approved operation. For local builds use isolated database and Next cache directories, disable admin revalidation credentials and never deploy generated review bundles.
