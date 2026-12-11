# OpenMockTest.com

Free, bilingual (English / हिंदी) CBT mock-test platform for Indian government-exam
aspirants (SSC, Railways, State Police, Banking).

## Stack

- Next.js 15 (App Router) + React 19 + strict TypeScript
- Tailwind CSS 3.4 (the mockups target v3, not v4)
- Supabase (Google OAuth, Postgres/RLS) + Drizzle ORM (postgres.js driver)
- Cloudflare Workers via `@opennextjs/cloudflare`
- Vitest + Playwright; pixelmatch visual diffs

## Source of truth

- `AGENTS.md`: working agreement, product rules, security conventions
- `docs/build/BUILD_STEPS.md`: implementation steps
- `docs/build/FEATURE_PARITY.md`: UI + feature parity spec
- `docs/build/PROGRESS.md`: current status
- `docs/build/DEVIATIONS.md`: every intentional difference from a mockup
- `design/*.html`: read-only visual mockups

## Commands

```bash
npm run dev
npm run build
npm run cf:build
npm run typecheck
npm run lint
npm run test
npm run test:integration
npm run test:e2e
npm run parity
npm run visual
npm run design:css
npm run import:dry
npm run import
```

## First run

```bash
npm install
npx playwright install chromium
npm run design:css   # required before npm run parity / npm run visual
```

`design:css` compiles Tailwind into `design/.compiled.css` (gitignored); the parity harness
serves it in place of the mockups' Play CDN script so mockups render offline.

Mockup fixtures (`tests/fixtures/home.json`, `attempt.json`, `result.json`) are committed and
regenerated from the mockups with:

```bash
node --experimental-strip-types data/scripts/extract-fixtures.ts
```

Copy `.env.example` to `.env.local` and fill in values before running auth, database
or import features.
