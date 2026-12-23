# Production Deployment Guide

## Step 40 — Free deployment configuration

Keep the existing Worker at `https://openmocktest.rajpal010304.workers.dev` with `workers_dev` enabled. Do not add billing, paid subscriptions, a new zone, a domain purchase or R2 checkout. The connected account allows Worker checks but does not expose subscription details to this connection. Confirm the Free plan in the dashboard before a live release. The local checks measure package limits and cannot certify runtime CPU, daily requests, database usage or account charges.

1. Keep the website origin in the build environment aligned with wrangler.jsonc and the Supabase redirect allowlist. Preserve the existing Hyperdrive, KV, static asset, image and self-reference bindings. Do not put secrets in wrangler.jsonc.
2. Keep diagrams under `public/images/`. The current absolute diagram URLs use the Worker origin. Preserve that origin when importing new data. New bundled diagrams require a build and deploy. Leave `CMS_IMAGES` unbound. CMS file uploads stay disabled. The R2 procedures below are historical options outside this configuration.
3. Run `npm run cf:build` and then `npm run cf:check`. Each manual build uses a fresh catalog cache key. The check validates the canonical origin, build marker, asset build ID, PYQ detail and attempt routes in all four catalogs, and bundled diagram contents. It copies OpenNext's static cache into the asset directory and runs Wrangler in dry-run mode. Neither command publishes the Worker.
4. Compare the reported shift counts with expected publications. The initial counts were 24 NTPC Graduate, 57 NTPC Undergraduate, 46 SSC CGL and 59 SSC GD. Review [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) before changing the checks. The file budget includes cached pages. Keep Worker traffic within the Free request and CPU limits.
5. For a separately authorized release use the checked package with `npx opennextjs-cloudflare deploy`, or use `npm run deploy` for a fresh checked build. The supervised FAQ and catalog runner also checks the package before deploying. After release verify the public catalog marker, guest CBT and Google admin login.

## Step 39 — Initial owner assigned

The hosted project has one verified Google Super Admin and one matching initial staff activity record. Do not repeat bootstrap. Auth credentials and profile roles were unchanged. The current Worker returned 404 for an unauthenticated request to `/admin/`. Verify the signed-in owner's panel and guest login redirect after deploying the admin build.

## Step 38 — Hosted public schema through 0011

On 23 December 2026 Supabase recorded migration `20261223071630` (`openmocktest_public_admin_0004_through_0011`). The approved scope was public application tables only. No Auth changes, staff assignment, runner start or Worker deployment took place. A managed recovery point including Auth remains unverified.

**Do not replay 0003–0011.** The hosted Drizzle journal still lists 0001 and 0002. The guest receipt schema for 0003 was verified separately. Supabase records 0004 through 0011 together as one migration. Keep automatic Drizzle migration disabled until those histories are reconciled. The Step 36 rollout order and Step 37 snapshot procedure describe the previous baseline. The snapshot command deliberately rejects a 26-table database. Arrange fresh backup coverage for the new schema before further imports or schema changes.

The production change ran as a single atomic block with a short lock timeout. A forced late verification failure on a local restore rolled the entire block back. The normal run then passed locally and on the hosted project. The release preflight and postflight SQL files remain usable for read-only verification.

- 26 public tables with RLS, 11 existing SELECT policies, no grant mismatches and no missing immutability triggers.
- 1,318 published papers and 1,318 initial versions containing 37,316 question links. No missing snapshots. All 16 original table data digests matched the application backup before and after migration.
- Database size measured 119,166,643 bytes, including 27,402,240 bytes for paper versions. Recheck actual size before bulk imports.
- At migration time there were no staff memberships or queued jobs. Step 39 records the subsequent bootstrap. Keep publishing paused until the release runner is ready.

## Step 37 — Public data backup and migration preparation

On 23 December 2026 the 0003 application data was backed up and restored in an isolated local database. The export covers the pre-migration public tables only.

### Snapshot procedure for the 0003 baseline

1. Confirm the target project and run the Step 36 preflight. Use the same revision of migrations 0001–0011 for export and rehearsal. The script expects the original 16 public tables and rejects a changed table set. It uses the project URL and transaction pooler from the local environment.
2. Choose a new absolute directory inside private, access-controlled storage outside the checkout. Run `npm run release:snapshot -- backup "$snapshot"`. The command streams PostgreSQL COPY text from one read-only repeatable-read transaction, compresses one file per table and writes the SHA-256 manifest last. An incomplete directory is unusable. Never commit or share the files. They contain profile data and answer keys. Compression provides no encryption.
3. Use a dedicated password-protected PostgreSQL instance on 127.0.0.1 with roles anon, authenticated and service_role. Create a new empty database named with the `omt_rehearsal_` prefix. Set both database URLs in an isolated shell to its direct loopback URL with explicit port, as required by the rehearsal guard. Run `npm run release:snapshot -- verify "$snapshot"` from the repository root. The local operator must be able to create schemas and triggers.
4. Verification creates local Auth foreign-key records from profile IDs, restores 0001–0003 tables, compares every table digest, then applies 0004–0011 and runs both SQL checks. Failure rolls back the transaction. Success retains the disposable copy for inspection. Stop and remove the isolated cluster and its temporary credentials after use. Never point an app or runner at this copy. Auth credentials, OAuth identities, sessions, provider configuration, migration journals and image files are outside this export.

### Dataset capacity

The local PostgreSQL 18 rehearsal restored 33,847 questions and 37,316 links across 1,318 published papers. Migration 0007 took 3.1 seconds locally. The database grew from 66.1 MB to 93.9 MB. Paper versions alone occupied 27.3 MB. Hosted PostgreSQL 17 timing and storage can differ. Using the previous hosted size of 91.4 MB plus local migration growth gives a rough 119 MB starting estimate after rollout.

Questions (48.9 MB), links (6.9 MB) and first snapshots (27.3 MB) together averaged about 25 MB per 10,000 unique questions at this mix. Average compressed snapshot payloads were 14,700 bytes for RRB NTPC including drills, 33,580 for SSC GD and 56,524 for SSC CGL. Reuse, bilingual passages and question lengths change these figures. Each new revision retains earlier versions. Before a large batch, measure a representative staging import and snapshot, include room for attempts and future corrections, and compare actual database size with the 500 MB project budget. Track egress separately.

## Step 36 — Release decision on 23 December 2026

Historical pre-migration audit. Step 38 supersedes the migration status below. The available Supabase connector did not expose a backup inventory. The local restore in Step 35 covers test data only.

### Read-only findings

- The production Drizzle journal contains entries 1 and 2. Both hashes matched the repository. The separate Supabase migration list was empty. The guest receipt table already matches 0003, including the primary and foreign keys, receipt timestamp default, age index, RLS and client restrictions. Replaying 0003 would try to create an existing table.
- The database used 91,412,147 bytes. All 16 existing public tables had RLS enabled. The 11 SELECT policies matched the matrix below. No unexpected client grants were found. All 1,318 published tests had at least one published question joined to a section, satisfying the empty-paper check in 0007. Snapshot storage and migration runtime at this scale remain unmeasured.
- Worker `openmocktest` was serving version `17b93699-a6f8-4107-99a3-f4cde6b82a12` at 100 percent. Recheck the version immediately before deployment. Hyperdrive and PUBLIC_PAPERS identifiers and the site origin matched wrangler.jsonc. Supabase and import secret bindings were present. Values were not inspected.
- The configured origin and homepage canonical were `https://openmocktest.rajpal010304.workers.dev`. No Workers custom domain was listed for this service. Confirm the intended origin and OAuth redirects before switching domains. The homepage, login, robots, sitemap and one PNG and WebP each returned HTTP 200.
- Cloudflare reported R2 disabled (10042). All 210 distinct diagram URLs used the Worker origin and matched files in public/images. Keep these assets in the build. R2 uploads remain unavailable.

### Rollout order

1. Pause imports, publishing and the runner. Record the current Worker version, backup identifier, recovery time and source counts. Restore to isolated staging first. Run [release-preflight.sql](../data/scripts/release-preflight.sql) with an operator role on the target and staging. Compare the Drizzle journal separately with `select id, hash, created_at from drizzle.__drizzle_migrations order by id`. Stop on unexpected schema drift, grant mismatches, disabled RLS, extra policies or empty papers.
2. Use the verified manual baseline through 0003. Apply only the reviewed 0004–0011 SQL files in numeric order, each in a transaction. Check storage, time and snapshot coverage after 0007 before continuing. If the 500 MB budget cannot accommodate the snapshots and growth, stop. Record files and hashes in the release log. Manual SQL does not update the Drizzle journal. Keep automatic migration disabled until the histories are reconciled.
3. Rerun preflight. Expect 26 tables, 11 SELECT policies with the same predicates, all schema flags except the optional journal true, and no missing or unlisted tables. Run [release-postflight.sql](../data/scripts/release-postflight.sql). Require zero missing snapshots, no missing guards and no client access to the snapshot function. Compare legacy attempts to the pre-migration count before allowing new writes. Bootstrap the verified owner as described below. Confirm at least one verified owner and review every outstanding FAQ and catalog job before starting the runner.
4. Verify the staging Worker build, bindings, rate limits, Google sign-in, guest grading, admin access and a supervised publish and rollback. Repeat the approved procedure on production only after staging and backup checks pass. Do not promote the local test build. Follow the Step 35 recovery procedure if verification fails.

Deployment and operations reference for **OpenMockTest.com** on **Next.js 15 + OpenNext (`@opennextjs/cloudflare`) + Cloudflare Workers + Supabase Postgres/Auth**.

---

## 1. Environment Variables (`.env.example`)

Copy `.env.example` to `.env.local` (preferred) or `.env` for local development—`.env.local` takes precedence over `.env` in `vitest.config.mts`, `data/scripts/import-dataset.ts`, and `@next/env` (`loadEnvConfig`)—and set `NEXT_PUBLIC_*` variables in your CI/build environment before running `npm run cf:build`. Never commit secrets to git and never print secret values in CI logs.

### Production / Build / Runtime Variables

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Build + Server + Client | Canonical site origin (`https://openmocktest.com` in production, or `https://openmocktest.rajpal010304.workers.dev` on staging). Used for metadata, canonicals, `sitemap.xml`, `robots.txt`, WhatsApp share URLs, and post-import `/api/admin/revalidate/` calls. |
| `NEXT_PUBLIC_SUPABASE_URL` | Build + Server + Client | Production Supabase project URL (`https://<prod-ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Build + Server + Client | Production Supabase public `anon` key paired with `NEXT_PUBLIC_SUPABASE_URL`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Secret only | Production Supabase service-role key. Referenced **only** in `src/lib/supabase/admin.ts` (`import 'server-only'`) for `DELETE /api/profile/` (`auth.admin.deleteUser`). Store as a Cloudflare Worker secret. |
| `DATABASE_URL` | Server / CLI Secret | Supavisor transaction pooler URL (`port 6543`, used with `postgres.js` `prepare: false, max: 1`). Required for Drizzle migrations, `npm run import`, and local Next.js runs; Workers runtime prefers the `HYPERDRIVE` binding when present (`src/db/index.ts`). |
| `ADMIN_IMPORT_SECRET` | Server / CLI Secret | Shared secret validated in constant time (`x-admin-secret`) by `POST /api/admin/revalidate/`. Expects a strict 2-tag JSON payload: `{"tags":["catalog","mock:<slug>"]}` (one `'catalog'` tag and one `mock:<slug>` tag per call). Store as a Cloudflare Worker secret. |
| `INTERNAL_AUTH_HEADER_SECRET` | Server Secret only | Dedicated HMAC-SHA256 secret used by middleware (`src/lib/supabase/middleware.ts`) to sign the short-lived `x-omt-verified-user` internal request header and by `src/server/auth.ts` to verify it without repeating `supabase.auth.getUser()`. Store as a Cloudflare Worker secret; never expose via `NEXT_PUBLIC_*`. |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Build + Client | Google AdSense publisher ID (`ca-pub-...`). When unset, AdSense `<Script>` is omitted and Home/Result omit placeholder bands unless `NEXT_PUBLIC_SHOW_AD_PLACEHOLDER=1`. |
| `NEXT_PUBLIC_HUB_AD_SLOT_1` | Unused (legacy) | **Unused in `src/`.** Left over from the retired legacy `/rrb-ntpc/` hub (which now 308-redirects to `/rrb-ntpc-graduate/`). Keep unset unless re-introduced. |
| `NEXT_PUBLIC_HUB_AD_SLOT_2` | Unused (legacy) | **Unused in `src/`.** Left over from the retired legacy `/rrb-ntpc/` hub (which now 308-redirects to `/rrb-ntpc-graduate/`). Keep unset unless re-introduced. |
| `NEXT_PUBLIC_SHOW_AD_PLACEHOLDER` | Build + Client (optional) | Set to `1` in local/visual test builds to render dashed 100 px placeholder bands when `NEXT_PUBLIC_ADSENSE_CLIENT` is unset (`HomeAdSlot.tsx`, `ResultAdSlot.tsx`). |
| `NEXT_PUBLIC_ENABLE_UTM_INSPECTOR` | Build + Client (optional) | Set to `1` to show the developer UTM inspector panel (`#utm-inspector-panel`) on result pages (`ResultCoreView.tsx`). |
| `NEXT_PUBLIC_ENABLE_BLUEPRINT_JSON` | Build + Client (optional) | Set to `1` to show the `#open-json-btn` blueprint JSON modal on CBT landing views (`CbtBlueprintLanding.tsx`). |
| `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` | Build + Server + CLI | Public HTTPS origin hosting question diagrams when Cloudflare R2 (or another external image host) is active. Leave unset to store/serve same-origin `/images/` paths from Worker `ASSETS` (`public/images/`); confirm the active value before running imports so DB `image_url` entries match hosted assets. Configures `next.config.ts` `images.remotePatterns` and `validateDataset` image host checks. |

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

### Admin FAQ review (migration 0005)

After 0004, apply `src/db/migrations/0005_faq_review.sql` in a transaction before
deploying the review panel. Expect 19 public tables. Check that `faq_events` has
RLS enabled, zero policies and zero anon/authenticated grants. The panel appends
events for the first homepage FAQ (`home-free-tests`). A save creates a new version.
Review decisions refer to that version. The latest 25 events are visible in the
panel. The full history stays in the database.

### Automatic FAQ releases (migration 0006)

Apply `src/db/migrations/0006_faq_releases.sql` once after 0005, before building
the application. Expect 20 public tables. Verify RLS on `faq_releases`, no client
grants and zero policies. The migration queues only the latest existing publish
request. Check that request before enabling the runner. New publication requests
and their queue entries commit in the same transaction.

Run one supervised process on a dedicated build machine with a clean checkout of
the approved source revision, `npm ci`, the default Next output directory and no
concurrent deploys or builds. Run from the project root. Export the production
build environment described in §4, including `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`
for the actual HTTPS Worker origin and public auth settings. Provide
`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` through the runner's secret
store. Keep test variables and local env files off the runner. Leave
`FAQ_RELEASE_ID` unset. The runner sets it for one build. Deployment credentials
belong on the runner only. Use the same production Worker configured in wrangler.jsonc.

- Start `npm run faq:runner -- --deploy --watch` for automatic processing every
  15 seconds. Without `--watch`, one invocation handles at most one request.
- The runner builds with OpenNext, verifies the FAQ HTML and JSON-LD, then
  deploys and checks the public homepage for the exact release marker and content.
  The public check retries up to 12 times. Ordinary builds reuse the last verified
  content. A draft saved during a build is excluded from that release.
- Only Admin and Super Admin can retry a failed request or restore the previous
  verified FAQ. Rollback rebuilds the FAQ using the runner's current source.
  The first rollback restores the original homepage FAQ. A failed build leaves
  the previous deployment active. If deployment or verification is unconfirmed,
  inspect the Worker and homepage before retrying or restoring the last verified
  version. The previous Live label represents the last confirmed version.
- If the runner is killed mid-release, stop it and confirm its child processes
  have exited. Check Worker traffic and the homepage marker. After resolving any
  active deployment, in a trusted SQL session mark the interrupted row failed
  using its exact id and expected state as guards. Set `failure` to `build` for
  building or `verify` for deploying, and update `updated_at`. Restart the runner
  and use Retry. An in-flight row deliberately blocks another deployment.

For an isolated rehearsal set `DATABASE_URL` and `TEST_DATABASE_URL` to the same
disposable PostgreSQL database on 127.0.0.1. Run `npm run faq:runner -- --local`.
This runs Next's production build and verifies the generated HTML. The rehearsal
updates release status only in the disposable database and skips Cloudflare.

### Admin panel foundation (migration 0004)

The 16-table production snapshot below predates this change. Verify 0001–0003 against
the actual schema before applying `src/db/migrations/0004_staff_access.sql` once in
a transaction. The hosted migration journal may be missing 0003. After 0004 expect
18 public tables, including two additional RLS-enabled tables with no client grants
or policies, `staff_members` and `staff_activity`. The request-scoped database role
needs to read the verified account fields in `auth.users`.

The owner signs in with Google once. Confirm the intended email with the owner
and match it to exactly one verified Google identity and profile in Supabase Auth.
Never infer ownership from the number of users. In a trusted SQL session, bind
the verified UUID as $1 and the confirmed email as $2 to the statement below.
Run it inside a transaction after taking `LOCK TABLE public.staff_members IN EXCLUSIVE MODE`.
Commit only after checking exactly one membership and one corresponding initial
activity entry. Roll back on any mismatch. Keep account identifiers out of Git.

```sql
WITH owner AS (
  INSERT INTO public.staff_members (user_id, role)
  SELECT u.id, 'super_admin' FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  WHERE u.id = $1::uuid AND lower(u.email) = lower($2::text)
    AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
    AND (u.banned_until IS NULL OR u.banned_until <= now())
    AND u.raw_app_meta_data ->> 'provider' = 'google'
    AND EXISTS (SELECT 1 FROM auth.identities i WHERE i.user_id = u.id AND i.provider = 'google')
    AND NOT EXISTS (SELECT 1 FROM public.staff_members)
    AND NOT EXISTS (SELECT 1 FROM public.staff_activity)
  RETURNING user_id, role
)
INSERT INTO public.staff_activity (actor_id, target_id, next_role)
SELECT user_id, user_id, role FROM owner
RETURNING id;
```

Open `/admin/` with that account. Add other verified Google accounts by email.
Only the owner can manage access. Profile roles and import credentials grant no
panel access. Membership restricts account deletion until access is removed.
Ownership transfer requires a trusted database transaction that verifies the new
owner, assigns ownership before removing the old membership and records both changes.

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
2. Apply migrations through `0007_paper_versions.sql` to the disposable test database. The sync test archives the test catalog parents because version history is immutable.
3. Set `TEST_DATABASE_URL`, `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, and `TEST_SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (or `.env`; `.env.local` takes precedence) or CI secrets.
4. The E2E spec explicitly asserts `TEST_SUPABASE_URL !== NEXT_PUBLIC_SUPABASE_URL` and `TEST_DATABASE_URL !== DATABASE_URL` before creating a confirmed test user via `admin.createUser({ email_confirm: true })`, signing in with `signInWithPassword`, verifying single-shot `omt:unsynced` cloud sync, and cleaning up all test records/users afterwards.

### Database Migrations & Exact RLS / Policy Verification

The following three migrations describe the historical baseline. The repository journal now extends through 0011. See Step 38 for the existing hosted database. Do not run `drizzle-kit migrate` against the unreconciled journal.
1. `src/db/migrations/0001_init.sql` (15 tables, `private.handle_new_user()` signup trigger, `public.bump_score_bucket()`, `REVOKE ALL` + RLS policies)
2. `src/db/migrations/0002_ntpc_language_and_precision.sql` (`mock_tests.language`, nullable translations, `numeric(12, 10)` negative marking precision)
3. `src/db/migrations/0003_guest_grade_receipts.sql` (16th table: `guest_grade_receipts`, RLS enabled, `REVOKE ALL FROM anon, authenticated`, 0 policies, `guest_grade_receipts_age` index; operational notes in §6)

Run these exact verification queries in the Supabase SQL Editor after migrating and confirm every assertion passes:

```sql
-- 1. Confirm RLS is enabled on ALL 16 tables in public (every row must show true):
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by 1;

-- Cross-check via pg_tables (all 16 rows must have rowsecurity = true):
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by 1;
```

```sql
-- 2. Confirm exact RLS policies (expect 11 SELECT policies total; ZERO rows for
--    questions, mock_test_questions, daily_quizzes, score_histogram, and guest_grade_receipts):
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by 1, 2;

-- Explicit zero-policy assertion for secret/server-only tables (must return 0 rows):
select tablename, policyname, roles, cmd
from pg_policies
where schemaname = 'public'
  and tablename in ('questions', 'mock_test_questions', 'daily_quizzes', 'score_histogram', 'guest_grade_receipts');
```

Expected policy matrix (11 policies, all `cmd = 'SELECT'`):
- Public catalog (`anon, authenticated`): `exams` (`is_active`), `exam_sections` (`true`), `chapters` (`true`), `mock_tests` (`is_published`), `typing_passages` (`true`).
- User own-row reads (`authenticated`): `profiles` (`id = (select auth.uid())`), `test_attempts`, `user_chapter_stats`, `user_bookmarks`, `user_typing_scores`, `user_daily_quiz_attempts` (`user_id = (select auth.uid())`).
- Zero `anon` / `authenticated` policies or table grants on all 5 server-only tables: `questions`, `mock_test_questions`, `daily_quizzes`, `score_histogram`, and `guest_grade_receipts`.

```sql
-- 3. Confirm anon/authenticated have NO INSERT/UPDATE/DELETE grants anywhere in public
--    and NO grants at all on questions, mock_test_questions, daily_quizzes, score_histogram, guest_grade_receipts:
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
```

---

## 3. Image Hosting & Dataset Import

### Current setup with bundled diagrams

Cloudflare R2 is intentionally disabled for this deployment.
- **210 diagram assets** are mirrored into `public/images/<folder>/` and served by Worker `ASSETS`: **12 PNGs** for CEN 06/2025 RRB NTPC Graduate, **12 PNGs** for SSC CGL Tier 1 2025 (24 PNGs total), and **186 `.webp` files** for SSC GD Constable 2026 (2.88 MiB; UG has 0).
- Leave `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` unset to store same-origin `/images/` URLs for bundled diagrams. When it is set, the importer resolves the same keys against that HTTPS origin (confirm the active setting before running imports so DB `image_url` values match hosted assets).

### Historical R2 option (excluded from the free deployment)

1. Enable R2 in the Cloudflare Dashboard and create two buckets:
   - `openmocktest-images` (publicly readable question diagrams)
   - `openmocktest-cache` (Next.js incremental cache for OpenNext)
2. Attach a public custom domain (e.g., `https://img.openmocktest.com`, deferred until the custom domain is active; or `r2.dev` interim) to `openmocktest-images`.
3. Upload all 24 referenced PNG assets (12 NTPC Graduate + 12 SSC CGL; UG has 0) preserving the `images/<folder>/qNNN.png` key structure, with `Cache-Control: public, max-age=31536000, immutable`.
4. Enable the R2 incremental cache binding in `wrangler.jsonc` (currently commented out at lines 44–47):
   ```jsonc
   "r2_buckets": [
     { "binding": "NEXT_INC_CACHE_R2_BUCKET", "bucket_name": "openmocktest-cache" }
   ]
   ```
   Also replace `staticAssetsIncrementalCache` in `open-next.config.ts` with the R2 incremental cache override when switching off read-only static-assets caching.
5. Update `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` (build + import env), re-import **both** NTPC (`162` papers: 48 Graduate with diagrams + 114 image-free UG) **and** SSC CGL (`92` papers, 12 diagrams) so DB `image_url` rows switch to R2, and **refresh `paper:v1:*` KV entries for all diagram-bearing papers** (verifying HTTP 200 payloads serve R2 URLs). Only *after* KV refresh passes should you remove the temporary `public/images/` directory from the repo, rebuild (`npm run cf:build`), and redeploy—otherwise KV payloads will point at deleted `/images/` paths.

### Dataset Import (`npm run import`)

Ensure `0001_init.sql`, `0002_ntpc_language_and_precision.sql`, and `0003_guest_grade_receipts.sql` are applied, the `rrb-ntpc` row exists in `exams`, and `DATABASE_URL` is set. The default input is `data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean`. Only the files under `papers/English/` and `papers/Hindi/` are used as import inputs.

> [!IMPORTANT]
> **Deploy the revalidation API before refreshing paper KV:** When importing updated datasets before deploying a Worker version that changes the public payload or revalidation contract (for example, adding `provenance` fields or text normalization), explicitly pass `ADMIN_IMPORT_SECRET=''` on the import command. `data/scripts/import-dataset.ts` calls `process.loadEnvFile('.env.local' / '.env')`, which does not override already-set keys. Deploy the Worker first, then run the importer cache-only revalidation mode against the deployed endpoint.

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

The schedule needs three ordered question IDs per IST day (GK, Reasoning, Maths). A read-only check exits 1 when a date is missing in the next seven IST days, including today.

~~~bash
npm run quiz:schedule -- --check-buffer
npm run quiz:schedule -- --from 2027-01-25 --days 30 --export-review qa-audit/daily-quiz-review.json
~~~

Review the full exported plan, including each English and Hindi source ID, stem, options, key, and explanation. The two editions retain independent question order. A shared slot, chapter, and keyed index are candidate filters. Confirm that the languages ask the same question and that the keyed option has the same meaning before applying the file.

~~~bash
npm run quiz:schedule -- --from 2027-01-25 --days 30 --apply --review-file qa-audit/daily-quiz-review.json
~~~

The apply command checks the reviewed file against the current plan under the transaction lock. A changed plan requires a fresh export and review. Each accepted pair becomes one bilingual question used on one newly scheduled date. Existing dates and source questions are retained. The public quiz response exposes KV or database timing via Server-Timing. KV expires at midnight IST.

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

Both tracks publish through the shared `rrb-ntpc` catalog slug with dedicated public hubs (`/rrb-ntpc-graduate/` and `/rrb-ntpc-undergraduate/`; legacy `/rrb-ntpc/` 308-redirects to `/rrb-ntpc-graduate/`). The normal import updates UG paper keys. `--replace-ntpc` remains reserved for the Graduate 2026 collection.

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

Catalog invalidation uses `catalogKvKeysToInvalidate` (`src/lib/cache-keys.ts`), covering `practice:v1-v3`, `exam-counts:v1-v3`, `catalog:v1-v3:<slug>`, `chapters:v1-v2:<slug>`, and the shared `rrb-ntpc` base slug. `POST /api/admin/revalidate/` accepts a catalog tag, one paper tag, or both; duplicate tags and multiple paper tags fail with HTTP `400` (`INVALID_TAGS`). Importers call it once with `{"tags":["catalog"]}` (96 KV deletes), then in groups of three with `{"tags":["mock:<slug>"]}` (one paper refresh each). This keeps a 162-paper refresh to 162 puts and 96 deletes instead of 15,552 deletes. For an already committed dataset after a Worker deploy, `npm run import -- <dataset-root> --revalidate-only` runs source preflight and refreshes caches without writing to Postgres. A manual `wrangler kv bulk put --remote` is still available when payloads are already prepared; follow it with one catalog-only request. Cloudflare currently lists 1,000 KV writes and 1,000 deletes per day on Workers Free ([KV pricing and limits](https://developers.cloudflare.com/kv/platform/pricing/)). Calling `revalidateTag()` inside the route **cannot** refresh prerendered HTML/ISR pages on Cloudflare Workers while `open-next.config.ts` uses read-only `staticAssetsIncrementalCache`; KV entries update immediately, while prerendered HTML updates only on a new build/deploy.

### SSC GD Constable 2026 import (`npm run import:ssc-gd`)

The SSC GD 2026 dataset lives at `data/SSC-GD-2026-OpenMockTest-Enriched-v4/` (118 JSON papers = 59 English/Hindi shift pairs, 8,360 single-language question rows: 3,780 EN + 4,580 HI, 186 `.webp` diagrams under `public/images/ssc-gd-2026-*/`, 68 canonical chapters). It is preview-by-default, advisory-locked, and idempotent:

```bash
# Preflight only (no DB writes, does not load .env*)
npm run import:ssc-gd -- --dry-run

# Apply transactionally to DB (skip live Worker revalidation when deploying right after)
npm run import:ssc-gd -- --apply --skip-revalidate
```

The adapter (`src/lib/ssc-gd-adapter.ts`) maps `exam_slug: 'ssc-gd-2026'` → DB `exams.slug = 'ssc-gd'`, appends `-${language}` to `test_slug` / `set_slug` (fixing source slug collisions), stores `part_d_variant = null` on all rows (papers are asymmetric: 54 × 60Q/45m without Part D and 64 × 80Q/60m with single-variant Part D), escapes `&`/`<`/`>` + converts `\n` → `<br />` before `sanitizeRichText()`, maps `difficulty` `easy/medium/hard` → `1/2/3`, preserves the 9 official SSC answer-key discrepancies and 3 duplicate-option source items verbatim, and inserts only missing chapter slugs (`onConflictDoNothing`). Refresh the 118 `paper:v1:ssc-gd-*` KV keys after deploying (Option B bulk put + 1 revalidate).

---

## 4. Cloudflare Workers, Hyperdrive & Zone Rules

### NTPC Chapter Practice

After publishing the reviewed NTPC shift papers and verifying the chapter labels, run `npx tsx data/scripts/publish-ntpc-chapter-drills.ts` to preview drill and question counts for the selected `DATABASE_URL`. The `--apply` flag publishes the chapter drills in one transaction. It reuses question IDs and leaves existing attempts, published drills and shift papers intact. Revalidate the catalog after publication and check both languages at `/rrb-ntpc-graduate/chapter/ratio-and-proportion/` (the legacy `/rrb-ntpc/previous-year-question-papers/chapter/ratio-and-proportion/` path 308-redirects here).

### Hyperdrive & Worker Deploy

The `PUBLIC_PAPERS` KV binding serves cached public payloads for published papers (**162 NTPC + 92 SSC CGL + 118 SSC GD = 372**), plus catalog (`catalog:v3:*`, `chapters:v2:*`, `exam-counts:v3`), practice (`practice:v4`), and daily-quiz (`daily-quiz:v1:<IST-date>`) entries. The authenticated `POST /api/admin/revalidate/` endpoint accepts catalog-only, one-paper-only, or combined catalog and paper tags. It refreshes a paper from Postgres after an import and deletes its KV entry when the paper is unpublished. Paper IDs, question order, grading keys, and private attempt data remain in Postgres. The public paper endpoint reports `X-Paper-Source: kv` on a KV hit and falls back to the published catalog on a miss.

`open-next.config.ts` configures read-only `staticAssetsIncrementalCache` with `enableCacheInterception: true` to stay inside the Workers Free 10 ms CPU budget. Consequently, `revalidate = 3600` and `revalidateTag()` **cannot** regenerate prerendered HTML/ISR routes at runtime—HTML content is frozen at build time and refreshes on the next Worker deploy, whereas `PUBLIC_PAPERS` KV updates live.

*(Historical one-off note from the 13 Dec chapter-chip rollout:)* After deploying the CBT chapter chip, existing cached NTPC shift papers without chapter labels were refreshed in place via `/api/admin/revalidate/` (no reimport required). For current releases that change `toPublicQuestion()` output (such as `provenance`), deploy the new Worker first, then refresh `paper:v1:*` KV entries.

`wrangler.jsonc` already declares the production Hyperdrive binding:
- **Name / Binding:** `HYPERDRIVE` (`openmocktest-postgres`)
- **ID:** `20424d0734754b78b769cdf662cc123c`
- `src/db/index.ts` reads `getCloudflareContext().env.HYPERDRIVE?.connectionString` inside each request and falls back to `process.env.DATABASE_URL` only when running outside Cloudflare Workers.

Deploy sequence:
1. Ensure build-time `NEXT_PUBLIC_*` environment variables (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, optional `NEXT_PUBLIC_R2_PUBLIC_BASE_URL`, `NEXT_PUBLIC_ADSENSE_CLIENT`, `NEXT_PUBLIC_SHOW_AD_PLACEHOLDER`, `NEXT_PUBLIC_ENABLE_UTM_INSPECTOR`, `NEXT_PUBLIC_ENABLE_BLUEPRINT_JSON`) are exported. (`NEXT_PUBLIC_HUB_AD_SLOT_1` / `_2` are unused in `src/`.)
2. Push Worker runtime secrets (one-time or on rotation):
   ```bash
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put ADMIN_IMPORT_SECRET
   npx wrangler secret put INTERNAL_AUTH_HEADER_SECRET
   # Optional fallback if running without Hyperdrive:
   npx wrangler secret put DATABASE_URL
   ```
3. Prepare and check the bundle. Use the separate release instructions in Step 40 for publication.
   ```bash
   npm run cf:build
   npm run cf:check
   ```

### Additional Tool & Public API Routes

| Route | Method | Backing / Cache | Notes |
|---|---|---|---|
| `/api/revision/` | `POST` | Postgres (`withDb`), `private, no-store` | Untimed recall prompt fetch and server-side single-question grading (`src/app/api/revision/route.ts`). |
| `/api/practice/` | `GET` | KV `practice:v4` (300 s TTL) + DB fallback (`X-Practice-Source`) | Published exam counts and active English and Hindi typing passages (`src/app/api/practice/route.ts`). |
| `/api/diagnostic/` | `POST` | Stateless (`gradeAttempt`), `private, no-store` | 5-question NTPC readiness scorer (`src/app/api/diagnostic/route.ts`); legacy `Ntpc.tsx` UI widget was retired—confirm with owner whether to keep or remove the route. |

### Cloudflare Rate Limiting & Cache Rules (**Deferred — Custom Domain Zone Required**)

> [!NOTE]
> **Deferred per owner decision:** Adding or cutting over `openmocktest.com` / `www.openmocktest.com` is currently deferred; the site continues serving on `*.workers.dev`, which does not expose zone WAF Rate Limiting or Cache Rules. Apply the rules below once the custom domain is moved to Cloudflare DNS.

Because Worker isolates share no in-memory state (`AGENTS.md`), rate limiting and edge API caching are enforced at the Cloudflare zone layer once a custom domain (e.g., `openmocktest.com`) is onboarded to Cloudflare DNS:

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
   - *(Optional)* Apply a similar `30 requests / 1 minute` rule to `POST /api/revision/`, `POST /api/diagnostic/`, and `POST /api/daily-quiz/record/`.

2. **Cache Rule (Caching → Cache Rules):**
   - **Public Paper Payload (`/api/mocks/*/paper`):**
     - Expression: `(http.request.uri.path wildcard "/api/mocks/*/paper*") and (http.request.method eq "GET")`
     - Action: **Eligible for cache**, Edge TTL = **Use cache-control header if present** (the route emits `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` and `ETag`), Browser TTL = **Respect origin**.
     - Purge cached paper endpoints via Cloudflare Cache Purge after updating published papers (use `POST /api/admin/revalidate/` to refresh `PUBLIC_PAPERS` KV entries; prerendered HTML under `staticAssetsIncrementalCache` refreshes on deploy).

---

## 5. AdSense & SEO Hygiene

1. **Verify `public/ads.txt`:** Uncomment line 2 and replace `pub-XXXXXXXXXXXXXXXX` with your real Google AdSense publisher ID:
   ```text
   google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0
   ```
2. **Environment variables & slot IDs:**
   - Set `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-0000000000000000`.
   - `NEXT_PUBLIC_HUB_AD_SLOT_1` and `NEXT_PUBLIC_HUB_AD_SLOT_2` are **unused in `src/`** (left over from the retired legacy `/rrb-ntpc/` hub).
   - Before enabling live AdSense (`NEXT_PUBLIC_ADSENSE_CLIENT`), also replace the placeholder slot IDs in `src/components/home/HomePage.tsx` (`home-top`, `home-bottom`) and `src/components/result/ResultAdSlot.tsx` / `ResultCoreView.tsx` (`1111111111`, `2222222222`) with real AdSense unit IDs.
3. **CLS & policy guards (already enforced in code):**
   - Every `<ins className="adsbygoogle block">` renders inside `<ClsSafeAdSlot />` (`min-h-[100px] my-8`), and `src/app/globals.css` collapses unfilled slots (`ins.adsbygoogle[data-ad-status="unfilled"] { display: none !important; }`).
   - **Zero ad slots** appear on any CBT route (canonical `/rrb-ntpc-{graduate,undergraduate}/{mock-test,pyq}/[slug]/attempt/`, `/ssc-cgl/pyq/[slug]/attempt/`, `/ssc-gd/pyq/[slug]/attempt/`, `/rrb-ntpc-{graduate,undergraduate}/chapter/[chapterSlug]/`, and generic `/[examSlug]/mock-test/[setSlug]/`, `/[examSlug]/previous-year-question-papers/[paperSlug]/`).
   - Canonical NTPC, SSC CGL, and SSC GD attempt routes (`src/server/ntpc-pages.tsx`, `src/server/ssc-cgl-pages.tsx`, `src/server/ssc-gd-pages.tsx`), generic CBT routes, `/result/*`, `/dashboard/*`, and `/login/` emit `robots: { index: false, follow: false }`, are excluded from `src/app/sitemap.ts`, and remain crawlable in `src/app/robots.ts` (which disallows `/api/` only) so search engines can read the `noindex` directive.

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

## Guest grading receipts (migration 0003 — operational notes)

See §2 for migration ordering (`0001`–`0003`) and the 16-table / 5-zero-policy RLS verification queries. Confirm live DB status read-only during Step 2 (historical release notes record `0003` applied on 15 Dec 2026). Always back up the database (§6 above) before applying schema migrations to a new or unmigrated environment. An older Worker can run with this additive table in place; the current grade endpoint requires it. Confirm RLS is enabled, no anon or authenticated grants exist, and the server database role can read, insert and delete receipts. Use a disposable database to run the retry tests.

Each guest grade uses the paper UUID and random client attempt UUID to claim a score histogram update atomically. No answers, profile, IP or score are kept in receipts. The next grading calls prune at most 16 records older than 24 hours per request. This is a retry window, not permanent deduplication. Expired receipts can remain during inactivity. Monitor table and index sizes against the database budget. Keep rate limits on the grading endpoint.

Roll back application code first. Leave the additive table intact until no deployed Worker uses it. Removing the table or production data requires a separate approved operation. For local builds use isolated database and Next cache directories, disable admin revalidation credentials and never deploy generated review bundles.

## Step 18 · Paper version rollout

Before production activation, finish or drain in-flight attempts from the old client and pause imports. Check migration history, take a backup and measure available storage against a staging copy. Apply 0007 once, after earlier migrations. It snapshots published papers, including their private keys, and leaves unverifiable older attempts unlinked. Existing guest results remain on the device. An unbound attempt cannot be synced or submitted against a replacement answer key. Old in-progress tests need a fresh start.

Verify RLS and absence of client grants on paper_versions and paper_starts. Compare the number of distinct snapshotted test IDs against published tests. Monitor pg_total_relation_size for both tables within the 500 MB budget. Configure a Cloudflare rate limit for POST /api/mocks/*/paper/ before enabling the new client. A new start writes a permanent UUID binding so delayed guest sync remains possible. Resume requests only read it. Keep POST uncached. GET continues to serve the blueprint from KV.

Deploy client and server together. All three importers call capture_paper_versions(true) inside the import transaction. Future reviewed publications must call capture_paper_versions() in the same transaction as live edits, before invalidating catalog caches. This captures shared-question changes across published papers. Unpublish by clearing is_published, retaining the test row. Do not delete versions, recycle slugs or apply corrections directly outside the publication transaction. Check guest resume, saved reports and correction scoring before reopening imports.

## Step 19 · Catalog review and rebuilds

Apply migrations 0008 and 0009 after 0007 before switching either the admin app or the supervised runner. Verify RLS on catalog_events and catalog_builds, no client grants and the append-only event trigger. Run one supervised instance of the existing faq:runner with --deploy --watch in an isolated deployment environment. The local rehearsal uses --local and a disposable loopback DB as in Step 17. The runner sets CATALOG_BUILD_ID internally to separate prerender cache entries and verify the homepage build marker.

Question Managers and Super Admins can draft records. A different Reviewer can approve or request changes. Admins and Super Admins publish an approved version. Direct publication requires a Super Admin confirmation and creates a distinct event. The transaction updates the live row, captures affected paper snapshots and queues a build. Cache invalidation follows commit. New starts check active status directly. Static HTML changes after the runner deploys. New exam records do not create custom public routes or navigation, which are maintained in the exam and route config.

The runner batches queued catalog events when no FAQ job is in flight. Each job uses the live FAQ, never a draft. A failed build leaves the database publication intact. Inspect the runner logs and verify that no deployment is active before requeuing affected failed or interrupted catalog_builds rows by event_id. Recheck the live HTML marker and affected exam pages. Only a new deployment changes the static site. The marker verifies the build identity, not individual field values.

## Step 20 · Question Bank

Apply migrations through 0009 before deploying the admin app or running the updated CLI importers. This step reuses catalog_events for private question revisions and catalog_builds for linked paper refreshes. There is no new migration. Keep the supervised release runner from Step 19 running. The editor displays the latest 15 workflow actions. Database history is append-only.

In /admin/ open Question bank. Question Managers and Super Admins can add a draft or import a file. Search by English or Hindi text, external ID, chapter or workflow state. Save before sending to review. A different Reviewer approves or returns the draft with a reason. Admins and Super Admins publish approvals. A Super Admin can confirm a direct publication, recorded separately. A saved edit resets approval. Check linked papers before publishing an answer correction. Their new snapshots preserve older attempts. Publishing a standalone bank question does not assign it to a paper.

The file picker accepts a normalized schema_version 1 dataset or a JSON array containing the question objects described in BUILD_STEPS.md Step 3. For arrays, section and source may be omitted. Supply an external_id, an existing chapter_slug, text and four options per supplied language, plus a zero-based correct_index from 0 through 3. Keep the same answer order across languages. Use the configured R2 host for image URLs. The bank extracts questions only. Section assignment belongs to the paper builder.

Each batch is capped at 250 rows and 64 KB, including JSON encoding. Split larger uploads into arrays. Validate file checks data without writing. Create drafts revalidates and inserts the whole batch in one transaction. Duplicate IDs, unknown chapters and malformed rows block the batch. Edit existing IDs through the editor. CLI importers also reject IDs with bank history, including standalone drafts. Reconcile conflicting questions explicitly before repeating the import.

## Step 22 · Paper releases

Use the Step 19 runner and migrations through 0009. In Paper builder, save the draft and send it for review. A different Reviewer can approve or request changes with a reason. Admins and Super Admins publish approved papers. Super Admins can also confirm a direct publication. Saving an edit resets review. If a question or exam setting changes during review, check the new preview, save again and repeat review.

To stop new attempts, open a published paper and select Request unpublish. A Reviewer approves the withdrawal before an Admin or Super Admin confirms Unpublish. The database keeps the row, question links, historical attempts and snapshots. To restore it, save a new draft and repeat publication. Dataset importers reject slugs already released through Paper builder, including withdrawn papers.

Each release updates the database and queues a static rebuild together. Cache invalidation follows commit. Verify the configured public route after the runner deploys. If invalidation fails, clear the affected paper and catalog KV entries and verify the public catalog. Check that a withdrawn paper refuses a new start and an existing attempt can still resume.

## Step 23 · Imported SSC shifts

Paper builder reads the latest immutable importer revision for each SSC CGL and SSC GD shift. If its source label, language and question membership in each section match, review uses the source counts. Sections missing in the original are allowed. A question can retain its original subject placement when its chapter still matches the import. Reordering within a section preserves this match. Changing membership, language or the source label restores standard checks. New papers follow the normal exam pattern.

No migration or reimport is needed. After upgrading, reopen pending SSC reviews and save and resubmit any drafts flagged as changed. The review fingerprint now includes the imported layout. Check a short shift in the builder and verify its original question and mark totals after release.

## Step 24 · Homepage and dashboard layout releases

Use the Step 19 runner and migrations through 0009. The builder stores layout revisions in the private catalog event history. With no published revision each page keeps its default layout. Content Editors and Super Admins can reorder the four built-in sections and add up to eight bilingual cards per page. Each card uses plain text and an optional button from the configured routes. A draft can be incomplete. Submission requires translated headings and matching text and button fields.

In Visual page builder, choose the page, save the draft and send it for review. A separate Reviewer approves or requests changes with a reason. An Admin or Super Admin publishes the approved revision. Changes after approval require a fresh review. The dashboard overview reads its published revision on the next request. The homepage queues a static rebuild. Verify its HTML and language switch after deployment. For rollback, load an earlier layout from the latest 15 events or reset to the default, save and repeat review. Drafts and returned revisions never replace a published page.

## Step 25 · Practice pages and CMS images

Daily Quiz and Typing Test use the same review queue and static rebuild runner as the homepage. Each keeps one widget and one guide. Up to eight content blocks can be added. Expandable answers require a heading and answer in both languages. Add English and Hindi descriptions for every image before submitting. The site cover works with no R2 binding.

For uploads, add an entry with binding `CMS_IMAGES` and bucket name `openmocktest-images` to the Worker’s `r2_buckets` array when that bucket is available. Use the image bucket’s public HTTPS origin for `NEXT_PUBLIC_R2_PUBLIC_BASE_URL` at build time and runtime. This setting is shared with question images. Verify existing diagrams and the public `cms/` path before switching the origin. Redeploy the app after adding the binding. No database migration is needed.

Only Content Editors and Super Admins can browse and upload. The browser accepts PNG, JPEG and WebP files up to 8 MB, flattens transparency onto white and converts to WebP up to 1600 pixels per side and 60 KiB. Use a browser with WebP encoding. Select the uploaded thumbnail to attach it. Uploading writes a public object immediately, so use only material cleared for public access. Review controls placement on the page. Removing an image from a card preserves the object for older revisions. Avoid deleting referenced objects or overwriting their UUID keys.

## Step 26 — Exam hub and homepage publishing

The page builder has independent revisions for all 17 configured exam hubs. The homepage, Daily Quiz, Typing Test and hubs can override their search title and description. Enter the full title including any desired branding. The overrides also update social previews. Canonical URLs and indexing rules remain under application control. The student dashboard has no SEO fields.

To replace the homepage hero, complete both English and Hindi fields. Disable either customization to restore its defaults, then save and submit for review. Publishing an approved revision uses the existing static rebuild queue. Check the deployed page after the build finishes. No new environment variables or migrations are required.

## Step 30 — Daily Quiz calendar

Use Daily Quiz calendar in the admin sidebar to schedule a date after today in India. Open the calendar and choose the date. Question Managers and Super Admins can select one published PYQ pair each for general knowledge, reasoning and maths. The menu offers up to eight new pairs per subject at a time. Save the draft and send it for review. A separate Reviewer must compare both languages, all four choices, keys and explanations. Matching positions and answer indices do not prove that the translations agree. Request changes with a reason if any pair is unsuitable.

An Admin or Super Admin publishes the approved date. The server rechecks the source content and writes three independent questions and a single calendar entry in one transaction. There is no site rebuild. The date is locked and takes effect at midnight Asia/Kolkata. The public endpoint retains its existing fallback to the last scheduled quiz when there is a gap. The calendar excludes today from editing because a fallback response may already be cached.

Pending calendar drafts reserve pairs for other calendar selections until their date passes or their picks change. The offline scheduler retains its existing review-file workflow and shares the publication lock. It does not reserve unpublished calendar drafts. Coordinate bulk runs with the calendar team. If a source or date changes, refresh and review a new selection. No migration, new binding or environment variable is required.

## Step 31 — Typing passages

Open Typing passages in the admin sidebar. A Content Editor or Super Admin selects English or Hindi, enters plain text up to 2,000 characters, sets a difficulty and submits the saved draft. A different Reviewer checks the text and can request changes. An Admin or Super Admin publishes the approved version. Each language has its own history. Loading a previous version into the editor requires saving and reviewing it again before it replaces the live text.

Only published versions enter the public typing_passages table. Existing imported passages remain the fallback per language until first publication. An active run keeps its original ID and text. Keep old passage rows intact for scoring. The widget offers a language selector when both languages are available. Difficulty is editorial metadata and does not affect WPM or accuracy.

Publishing refreshes the Next.js typing-passages tag and invalidates the practice KV keys. Downstream caches can take several minutes to refresh. If a cache warning appears, check /api/practice/ and use the existing catalog revalidation procedure. No new migration or environment variable is required.

## Step 32 — Question reports

Apply migration 0010_question_reports.sql after 0009 and before deploying this release. It adds a private table with RLS and no anon or authenticated grants. Do not expose it through client policies. Enable a Cloudflare rate limiting rule for POST /api/question-reports with and without the trailing slash. Start with 10 requests per minute per source IP and adjust for shared networks. Monitor table growth and review retention practices for free-text feedback.

Guest submissions are limited to 500 characters of feedback. The application records the submitted context, staff notes and status, without collecting an account ID, email address or IP address from the reporter. Identical normalized reports within one IST day share an entry. Email drafts and clipboard copies remain independent.

Question Managers and Super Admins can create a correction draft for a matched paper and question. Opening a draft does not edit the live paper. Save the correction, send it to a separate Reviewer, then publish the approved version through the Question Bank. If a draft already exists, open it and coordinate the changes. Review unmatched reports manually. Resolve or dismiss with a staff note and reopen when needed. Reviewers have read-only inbox access. Content Editors do not have access.

## Student accounts

Apply `0011_student_changes.sql` after 0010 before deploying the account panel. Keep RLS enabled and client roles without grants. Admin and Super Admin can search non-staff profiles by name or exact email and view the latest ten saved attempts and staff changes per student. Only Super Admin can correct display name and preferred language. Each correction records the actor, student, time and fields changed in the same transaction. Deleting a student profile cascades to its change records.

Verify a correction with a test account and reload the student's dashboard. A competing profile edit must prompt a reload. For an application rollback retain the table and audit records.

## Step 35 — Isolated release rehearsal

Use a dedicated checkout and a disposable local PostgreSQL cluster containing test data only. The rehearsal writes to its database and replaces the local Next build. Keep the runner, dev server and all writers stopped. Never point this drill at a hosted service or a production replica.

### Back up and prove recovery

1. Record the PostgreSQL major version and source row counts. Check for external tablespaces and relocated WAL. The cold-copy procedure below requires a self-contained local data directory. Use matching PostgreSQL binaries.
2. Stop the test cluster cleanly with `pg_ctl -D "$source" -m fast stop`. Confirm shutdown. Outside the repository, create a private archive with `tar -cf "$archive" -C "$source" .`. Extract with `tar -xf "$archive" -C "$restore"` into a new empty directory. Compare relative paths and SHA-256 hashes for every source file before starting the copy. Stop on a mismatch.
3. Start only the restored copy with `pg_ctl -D "$restore" -l "$log" -o "-h 127.0.0.1 -p 51589" start` using a free local port. Check the recovery log and compare counts. From a separate maintenance database on this restored cluster, run `CREATE DATABASE omt_rehearsal_35 TEMPLATE postgres` if the test data is in postgres. Keep the original archive unchanged for retries.

### Exercise release and rollback

Use a clone with migrations through 0009, published paper snapshots, queued catalog work and a queued or failed FAQ publication whose content differs from the current homepage. Its actor must still be a verified Google Admin or Super Admin. No other active releases may be present. Set both `DATABASE_URL` and `TEST_DATABASE_URL` to the same direct loopback URL using 127.0.0.1, an explicit port and a database named `omt_rehearsal_35`. Use local public site and test auth settings. Remove deployment credentials.

Run `npm run release:rehearse`. Only for a restored snapshot of a stopped FAQ build, use `npm run release:rehearse -- --recover-building` to record the interrupted build as failed before retrying. Never recover a deploying release this way. Check actual deployment status first.

The command applies missing 0010 and 0011 tables, checks RLS and private table access, then runs three local production builds. It verifies the FAQ publication, rejects duplicate rollback, compares the restored FAQ with the prior snapshot or built-in baseline, and verifies the catalog rebuild. It checks the homepage HTML, FAQ structured data and selected row counts. A failed check exits nonzero. Investigate and start from a fresh clone before rerunning. Run browser smoke tests on the final build. Stop the restored instance and remove disposable copies after verification.

### Hosted release boundary

This drill does not deploy a Worker, back up R2 or verify hosted recovery. Before rollout, confirm hosted migration history and a recoverable backup, record the current Worker version, and verify the deployment runner and bindings. After deployment verify public HTML markers, login and a guest attempt. If verification fails, pause publishing and return to the last compatible Worker. Preserve new attempts, paper versions and audit rows. FAQ rollback rebuilds just that content with the current source. Treat database recovery as a separate operation requiring reconciliation of writes since the backup.

## Step 41 — Free production Worker and CMS release runner

The production Worker is `openmocktest` at `https://openmocktest.rajpal010304.workers.dev`. Step 41 deployed version `0031cef9-adfa-40ad-b487-29474490cde7` at 100% using the existing Wrangler OAuth login. Cloudflare returned zero account subscriptions. No payment method was entered and this release made no billing, custom-domain or R2 changes.

On Windows, the task `OpenMockTest Free CMS Release Runner` starts `data/scripts/start-release-runner.ps1` at the current user's logon. It launches `data/scripts/release-watch.ts` hidden from the repository root. The launcher avoids a duplicate watcher already running for this checkout. The current watcher stays active while the Windows user session, PC and network remain available; another login starts it again. Logs are written to `%LOCALAPPDATA%\OpenMockTest\Logs\cms-release-runner.log`.

The watcher validates the configured production site, Supabase project, transaction pooler and Cloudflare account. Before it starts the release child, it confirms exactly one verified Google Super Admin and no queued, building or deploying FAQ/catalog releases. The child removes `TEST_*`, `CLOUDFLARE_API_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY` and `ADMIN_IMPORT_SECRET`; Wrangler uses the existing per-user OAuth login. Approved FAQ and catalog releases continue through the existing review, publish, build, deploy and public-check workflow. `npm run release:watch:check` performs the same identity and queue checks without starting the watcher.

R2 remains disabled, so new CMS image uploads are unavailable. Existing bundled diagrams and the cover image remain served by the Worker. A guest request to `/admin/` redirects to Google login. The production OAuth handoff was checked, but a signed-in production session has not been exercised.

## Step 42 — RRB Group D v16 dataset

The v16 archive was checked by SHA-256 before import. Its 477 papers contain 45,660 question records across English (158 papers) and Hindi (319 papers), with 73 chapter slugs and 2,968 referenced WebP files. The package's outer image-count summary was stale; all actual image references were present and matched the extracted files. Historical papers retain their source question counts and section distributions.

Before the production write, a private snapshot of all 26 public tables was verified outside the repository. The additive `0012_add-science-subject.sql` migration was applied to the public schema only and recorded as `20261223125748`. The importer created 477 draft PYQ papers and 45,660 draft questions under an inactive `rrb-group-d` exam. There were 45,660 question links and 73 referenced chapters. Postflight found zero paper/count/position mismatches, invalid answer indices, language-shape errors or marking errors. The five answer-bearing tables keep RLS enabled and have no anon/authenticated policies or SELECT privileges. The database measured 232,453,811 bytes after import.

All 2,968 question image URLs point to `https://openmocktest.rajpal010304.workers.dev/images/rrb-group-d-v16/`. The Worker package passed with 6,740 files, 3,178 images and a 542,732-byte largest file. Live HEAD checks returned `200 image/webp` for all 2,968 assets; five transient network failures passed on retry. Worker version `319e84b4-0cf5-40c0-ae9c-b15559b81c0e` is at 100%. The homepage and Group D hub return 200, guest `/admin/` redirects to login, and a draft paper API request returns 404 with no answer fields. At the end of Step 42 the exam remained inactive pending content review.

This remains within the currently documented free limits: Supabase Free includes 500 MB database size ([pricing](https://supabase.com/pricing)); Workers Free allows 20,000 static files per version and 25 MiB per file ([limits](https://developers.cloudflare.com/workers/platform/limits/)). Static asset requests are free and unlimited and static asset storage has no additional cost ([Cloudflare billing and limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)). No R2, paid plan, custom domain or payment method was used for this import/deployment.

## Step 43 — Direct Super Admin publication of RRB Group D v16

The owner delegated the release path after confirming that production has one verified Google Super Admin and no separate Reviewer. The guarded `--activate-group-d` import published all 477 papers and 45,660 questions, activated only `rrb-group-d`, seeded 477 paper versions, and recorded a CMS `save` followed by the Super Admin `direct` event in one transaction. No Auth or staff membership was changed. The direct event was built and deployed by the existing release watcher.

The first post-transaction cache attempt reached the previous Worker, which rejected the new catalog-only and paper-only request forms with HTTP 400. No revalidation call changed KV. The watcher deployed the updated endpoint, then `--revalidate-only` invalidated the catalog once and refreshed all 477 paper keys without another database transaction. The public Group D hub, PYQ list, and representative CBT paper page returned 200. The paper API returned 93 public questions from KV with no `correct_index`, `explanation`, or raw `sourceExam` fields. Database verification found one direct event, one live catalog build, 477 versions, 45,660 published questions, and 260,183,731 bytes total database size. The five answer-bearing tables retain zero anon/authenticated policies and SELECT grants.

All 2,968 Group D image assets returned `200 image/webp`; three transient connection failures passed on retry. Worker version `17bdebc9-2d75-4e5d-923d-a1d51c71958c` is at 100%. `release:watch:check`, typecheck, lint, Drizzle check, focused route tests, dataset preflight, and cache-only revalidation passed. No schema or UI changes were required for publication.
