# Sign-in page redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the bare `/login/` card with the approved split-panel sign-in page, fix the guest dead-end loop, and send already-signed-in visitors to their destination.

**Architecture:** Two small pure helpers carry the logic that must be tested (guest href, signed-in redirect target); the page and form only render and call them. `LoginForm` becomes the split layout; `page.tsx` gains a server-side session check through the existing `serverClient()`. Copy lives in `src/lib/i18n.ts` beside the existing login keys.

**Tech Stack:** Next.js 15 App Router, React 19, Tailwind 3.4 (existing tokens), `lucide-react`, Vitest, Playwright, Supabase `@supabase/ssr`.

**Spec:** `docs/superpowers/specs/2026-12-16-login-page-design.md`

## Global Constraints

- Tailwind **3.4** and existing CSS variables only (`--site-navy`, `--site-brand`, `--site-canvas`, `--site-surface`); no raw hex except the Google mark.
- No new dependencies; icons come from `lucide-react`; the Google mark is inline SVG with `aria-hidden="true"`.
- Every visible string comes from `t(lang, key)`; `hi: Dictionary` forces EN/HI parity — a missing Hindi key must fail `typecheck`.
- Keep `#sign-in` and `#login-title`; add `#login-panel`, `#login-cta-google`, `#login-guest`, `#login-guest-note`.
- `metadata.robots` stays `noindex, follow: false`; `next` always passes through `safeNext`.
- No `any`, no `@ts-ignore`, no non-null `!` on external data.
- Google is the only provider; no new auth flow, no API route or DB change.
- Touch targets ≥ 44 px on mobile, contrast ≥ 4.5:1, one `h1`, `<main>` landmark.
- No fake counts, testimonials or ratings.

## Review Focus

- `next=/dashboard/…` must never become the guest link; today it loops back to `/login/` through middleware. Covered by Task 1.
- Off-site, protocol-relative and backslash `next` values must not reach any `href`. Covered by Task 1 and Task 2.
- A failing or slow Supabase session lookup must not 500 the page — the form still renders. Covered by Task 2.
- 360 px with Hindi copy must not scroll horizontally. Covered by Task 4.
- `?error=oauth` must be visible and actionable after a failed sign-in. Covered by Task 4.

---

### Task 1: Guest destination helper

**Files:**
- Create: `src/lib/login.ts`
- Test: `tests/unit/login-redirects.test.ts`

**Interfaces:**
- Consumes: `safeNext` from `src/lib/safe-next.ts`, `ROUTES` from `src/config/routes.ts`.
- Produces: `guestHrefFor(next: unknown): string`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { ROUTES } from '../../src/config/routes';
import { guestHrefFor } from '../../src/lib/login';

describe('guestHrefFor', () => {
  it('keeps a public destination', () => {
    expect(guestHrefFor('/rrb-ntpc-graduate/pyq/')).toBe('/rrb-ntpc-graduate/pyq/');
  });

  it('never sends a guest to a protected dashboard route', () => {
    expect(guestHrefFor(ROUTES.dashboard)).toBe(ROUTES.home);
    expect(guestHrefFor('/dashboard/settings/?tab=profile')).toBe(ROUTES.home);
  });

  it('never sends a guest back to the login page', () => {
    expect(guestHrefFor('/login/?next=%2Fdashboard%2F')).toBe(ROUTES.home);
  });

  it('falls back to home for off-site and malformed values', () => {
    expect(guestHrefFor('https://evil.example/')).toBe(ROUTES.home);
    expect(guestHrefFor('//evil.example')).toBe(ROUTES.home);
    expect(guestHrefFor(undefined)).toBe(ROUTES.home);
  });
});
```

- [ ] **Step 2: Run the test and watch it fail**

Run: `npx vitest run tests/unit/login-redirects.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/lib/login"`.

- [ ] **Step 3: Implement `guestHrefFor`**

```ts
// src/lib/login.ts
import { ROUTES } from '@/config/routes';
import { safeNext } from '@/lib/safe-next';

function within(target: string, base: string): boolean {
  const bare = base.replace(/\/$/, '');
  return target === bare || target.startsWith(base);
}

/** Where "Continue as a guest" may land: never a route middleware bounces back to /login/. */
export function guestHrefFor(next: unknown): string {
  const target = safeNext(next);
  if (within(target, ROUTES.login) || within(target, ROUTES.dashboard)) return ROUTES.home;
  return target;
}
```

- [ ] **Step 4: Run the test and watch it pass**

Run: `npx vitest run tests/unit/login-redirects.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Run the whole unit suite**

Run: `npx vitest run tests/unit`
Expected: PASS, no new failures.

- [ ] **Step 6: Commit**

```bash
git add src/lib/login.ts tests/unit/login-redirects.test.ts
git commit -m "add guest destination helper for the login page"
```

---

### Task 2: Signed-in redirect target

**Files:**
- Create: `src/app/login/session-redirect.ts`
- Test: `tests/unit/login-session.test.ts`

**Interfaces:**
- Consumes: `safeNext`, `ROUTES`.
- Produces: `type SessionLookup = () => Promise<{ user: unknown | null }>` and `signedInRedirectTarget(next: unknown, lookup: SessionLookup): Promise<string | null>`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from 'vitest';
import { ROUTES } from '../../src/config/routes';
import { signedInRedirectTarget } from '../../src/app/login/session-redirect';

const signedIn = async () => ({ user: { id: 'user-1' } });
const signedOut = async () => ({ user: null });

describe('signedInRedirectTarget', () => {
  it('returns null for a signed-out visitor', async () => {
    expect(await signedInRedirectTarget(ROUTES.dashboard, signedOut)).toBeNull();
  });

  it('sends a signed-in visitor to the requested destination', async () => {
    expect(await signedInRedirectTarget(ROUTES.dashboard, signedIn)).toBe(ROUTES.dashboard);
    expect(await signedInRedirectTarget('/result/demo-slug/', signedIn)).toBe('/result/demo-slug/');
  });

  it('never redirects a signed-in visitor back to the login page', async () => {
    expect(await signedInRedirectTarget('/login/?next=%2Fdashboard%2F', signedIn)).toBe(ROUTES.home);
  });

  it('drops off-site destinations', async () => {
    expect(await signedInRedirectTarget('https://evil.example/', signedIn)).toBe(ROUTES.home);
    expect(await signedInRedirectTarget('//evil.example', signedIn)).toBe(ROUTES.home);
  });

  it('renders the page when the session lookup fails', async () => {
    const failing = vi.fn(async () => { throw new Error('auth unavailable'); });
    expect(await signedInRedirectTarget(ROUTES.dashboard, failing)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test and watch it fail**

Run: `npx vitest run tests/unit/login-session.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/app/login/session-redirect"`.

- [ ] **Step 3: Implement `signedInRedirectTarget`**

```ts
// src/app/login/session-redirect.ts
import { ROUTES } from '@/config/routes';
import { safeNext } from '@/lib/safe-next';

export type SessionLookup = () => Promise<{ user: unknown | null }>;

/** Destination for an already-signed-in visitor, or null to show the sign-in form. */
export async function signedInRedirectTarget(
  next: unknown,
  lookup: SessionLookup,
): Promise<string | null> {
  let user: unknown | null = null;
  try {
    ({ user } = await lookup());
  } catch {
    return null;
  }
  if (!user) return null;
  const target = safeNext(next);
  return target.startsWith(ROUTES.login) ? ROUTES.home : target;
}
```

- [ ] **Step 4: Run the test and watch it pass**

Run: `npx vitest run tests/unit/login-session.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/app/login/session-redirect.ts tests/unit/login-session.test.ts
git commit -m "add signed-in redirect target helper for the login page"
```

---

### Task 3: Bilingual copy keys

**Files:**
- Modify: `src/lib/i18n.ts` (add 9 keys to `en`, 9 to `hi`)
- Test: `tests/unit/login-copy.test.ts`

**Interfaces:**
- Produces: `loginPanelKicker`, `loginPanelTitle`, `loginPanelLead`, `loginBenefitHistory`, `loginBenefitSync`, `loginBenefitCompare`, `loginBenefitBookmarks`, `loginTrust`, `loginGuestNote` on both `en` and `hi`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { en, hi } from '../../src/lib/i18n';

const keys = [
  'loginPanelKicker',
  'loginPanelTitle',
  'loginPanelLead',
  'loginBenefitHistory',
  'loginBenefitSync',
  'loginBenefitCompare',
  'loginBenefitBookmarks',
  'loginTrust',
  'loginGuestNote',
] as const;

describe('login page copy', () => {
  it.each(keys)('%s is present and translated in both languages', (key) => {
    expect(en[key].trim().length).toBeGreaterThan(0);
    expect(hi[key].trim().length).toBeGreaterThan(0);
    expect(hi[key]).not.toBe(en[key]);
  });
});
```

- [ ] **Step 2: Run the test and watch it fail**

Run: `npx vitest run tests/unit/login-copy.test.ts`
Expected: FAIL — `en[key]`/`hi[key]` is `undefined`, `TypeError` on `.trim()`.

- [ ] **Step 3: Add the keys to `en` and `hi`**

EN values (exact, from the spec):

| Key | Value |
|---|---|
| `loginPanelKicker` | `OPTIONAL ACCOUNT` |
| `loginPanelTitle` | `Keep your prep in one place.` |
| `loginPanelLead` | `Signing in is optional. Every mock, PYQ and drill stays free without an account.` |
| `loginBenefitHistory` | `Saved attempt history` |
| `loginBenefitSync` | `Guest attempts sync to your account` |
| `loginBenefitCompare` | `Re-attempt comparison` |
| `loginBenefitBookmarks` | `Bookmarks with your own notes` |
| `loginTrust` | `No OTP • No spam calls • Google sign-in only` |
| `loginGuestNote` | `Guest scores stay on this device until you sign in.` |

HI values (exact):

| Key | Value |
|---|---|
| `loginPanelKicker` | `वैकल्पिक अकाउंट` |
| `loginPanelTitle` | `आपकी पूरी तैयारी, एक जगह।` |
| `loginPanelLead` | `साइन इन करना वैकल्पिक है। हर मॉक, PYQ और ड्रिल बिना अकाउंट के मुफ़्त रहता है।` |
| `loginBenefitHistory` | `सेव किया गया टेस्ट रिकॉर्ड` |
| `loginBenefitSync` | `गेस्ट टेस्ट आपके अकाउंट में सिंक होते हैं` |
| `loginBenefitCompare` | `दोबारा प्रयास की तुलना` |
| `loginBenefitBookmarks` | `अपने नोट्स के साथ बुकमार्क` |
| `loginTrust` | `बिना OTP • कोई स्पैम कॉल नहीं • सिर्फ़ Google साइन-इन` |
| `loginGuestNote` | `साइन इन करने तक गेस्ट स्कोर इसी डिवाइस पर रहते हैं।` |

- [ ] **Step 4: Run the test and watch it pass**

Run: `npx vitest run tests/unit/login-copy.test.ts`
Expected: PASS (9 tests).

- [ ] **Step 5: Typecheck the dictionary**

Run: `npm run typecheck`
Expected: exit 0.

- [ ] **Step 6: Commit**

```bash
git add src/lib/i18n.ts tests/unit/login-copy.test.ts
git commit -m "add bilingual copy for the sign-in page"
```

---

### Task 4: Split-panel page, guest action, signed-in redirect

**Files:**
- Modify: `src/app/login/LoginForm.tsx`, `src/app/login/page.tsx`
- Test: `tests/e2e/login.spec.ts`

**Interfaces:**
- Consumes: `guestHrefFor` (Task 1), `signedInRedirectTarget` + `SessionLookup` (Task 2), 9 i18n keys (Task 3), `browserClient` from `@/lib/supabase/client`, `serverClient` from `@/lib/supabase/server`, `t` from `@/lib/i18n`.
- Produces: ids `#login-panel`, `#sign-in`, `#login-title`, `#login-cta-google`, `#login-guest`, `#login-guest-note`; `page.tsx` redirects signed-in visitors.

- [ ] **Step 1: Write the failing test**

```ts
import { expect, test } from '@playwright/test';
import { ROUTES } from '../../src/config/routes';

test.describe('login page', () => {
  test('offers Google sign-in, a safe guest exit and no indexing', async ({ page }) => {
    await page.goto(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.dashboard)}`);

    await expect(page.locator('#login-panel')).toBeVisible();
    await expect(page.locator('#sign-in')).toBeVisible();
    await expect(page.locator('#login-title')).toHaveText('Sign In');
    await expect(page.locator('#login-cta-google')).toContainText('Google');
    await expect(page.locator('#login-cta-google')).toBeEnabled();
    await expect(page.locator('#login-guest')).toHaveAttribute('href', ROUTES.home);
    await expect(page.locator('#login-guest-note')).toBeVisible();

    const robots = page.locator('meta[name="robots"]');
    await expect(robots).toHaveAttribute('content', /noindex/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('stacks panel above card on a 360px screen without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.dashboard)}`);

    await expect(page.locator('#login-panel')).toBeVisible();
    await expect(page.locator('#sign-in')).toBeVisible();

    const panelY = (await page.locator('#login-panel').boundingBox())?.y ?? -1;
    const cardY = (await page.locator('#sign-in').boundingBox())?.y ?? -1;
    expect(panelY).toBeGreaterThanOrEqual(0);
    expect(panelY).toBeLessThan(cardY);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('translates the whole page to Hindi', async ({ page }) => {
    await page.goto(ROUTES.login);
    await page.locator('#lang-btn-hi').click();

    await expect(page.locator('#login-title')).toHaveText('साइन इन');
    await expect(page.locator('#login-panel')).toContainText('आपकी पूरी तैयारी, एक जगह।');
    await expect(page.locator('#login-guest')).toContainText('अतिथि के रूप में जारी रखें');
  });

  test('shows a recoverable alert after a failed sign-in', async ({ page }) => {
    await page.goto(`${ROUTES.login}?error=oauth`);
    await expect(page.getByRole('alert')).toContainText('Sign-in could not be completed');
    await expect(page.locator('#login-cta-google')).toBeEnabled();
  });

  test('renders a readable dark theme', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('omt:theme', 'dark'));
    await page.goto(ROUTES.login);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('#login-title')).toBeVisible();
    await expect(page.locator('#login-cta-google')).toBeVisible();
  });
});
```

- [ ] **Step 2: Run the test and watch it fail**

Run: `npx playwright test tests/e2e/login.spec.ts`
Expected: FAIL — all five tests fail on `#login-panel` / `#login-cta-google` / `#login-guest` not found.

- [ ] **Step 3: Implement the page wiring in `src/app/login/page.tsx`**

```tsx
const target = await signedInRedirectTarget(params.next, async () => {
  const { data } = await serverClient().auth.getUser();
  return { user: data.user };
});
if (target) redirect(target);
```

`next` passes to the form as `safeNext(params.next)` and `error` as before. Imports added: `redirect` from `next/navigation`, `signedInRedirectTarget` from `./session-redirect`, `serverClient` from `@/lib/supabase/server`.

- [ ] **Step 4: Implement the split layout in `src/app/login/LoginForm.tsx`**

Structure (class strings are the decision; copy comes from `t`):

- Wrapper: `min-h-screen bg-slate-50 text-slate-900` + `lang={lang}`, keeping `<ResultHeader … hideSignInCta />` and `<ResultFooter lang={lang} />`.
- `<main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">`
- Container: `overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]`
- `<aside id="login-panel" aria-labelledby="login-panel-title" className="relative overflow-hidden bg-[var(--site-navy)] p-6 text-white sm:p-8 lg:p-10">` containing:
  - a decorative layer `aria-hidden="true"` (`absolute inset-0 opacity-40` with a CSS radial/dot gradient),
  - `BrandLockup size="compact"` in a `relative` div,
  - `<p className="mt-6 text-[11px] font-bold tracking-[0.18em] text-blue-300">` with `loginPanelKicker`,
  - `<h2 id="login-panel-title" className="mt-2 font-display text-2xl sm:text-3xl font-extrabold leading-tight">` with `loginPanelTitle`,
  - `<p className="mt-3 text-sm text-slate-300">` with `loginPanelLead`,
  - `<ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">` of four `<li className="flex items-start gap-3">` rows: icon tile `flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-200` + `<span className="text-sm font-semibold text-slate-100">` with the four benefit keys, using `History`, `CloudUpload`, `TrendingUp`, `Bookmark` from `lucide-react` (`size={18} aria-hidden="true"`),
  - `<p className="mt-6 border-t border-white/10 pt-4 text-xs font-semibold text-slate-300">` with `loginTrust`.
- `<section id="sign-in" aria-labelledby="login-title" className="p-6 sm:p-8 lg:p-10">` containing:
  - `<h1 id="login-title" className="font-display text-2xl font-extrabold text-[var(--site-navy)]">` with `t(lang, 'navSignIn')`,
  - `<p className="mt-2 text-sm text-slate-600">` with `loginHelp`,
  - `<button id="login-cta-google" type="button" onClick={signIn} disabled={busy} aria-busy={busy} className="site-button mt-6 flex w-full items-center justify-center gap-2.5 px-4 py-3 text-sm font-bold disabled:opacity-60">` with the inline 18 px four-colour Google SVG (`aria-hidden="true"`) and `t(lang, busy ? 'loginBusy' : 'loginGoogle')`,
  - `{failed && <p role="alert" className="mt-3 text-sm text-rose-700">{t(lang, 'loginError')}</p>}`,
  - `<Link id="login-guest" href={guestHrefFor(next)} className="site-button-secondary mt-5 flex min-h-[44px] w-full items-center justify-center px-4 py-3 text-sm font-bold">` with `t(lang, 'loginGuest')`,
  - `<p id="login-guest-note" className="mt-3 text-center text-xs text-slate-500">` with `loginGuestNote`.
- Mobile-first: the container stacks (panel then card) below `lg`; the benefits grid is two columns on `sm`. `signIn`, `busy`, `failed` and the OAuth callback URL logic stay exactly as they are today.

- [ ] **Step 5: Run the e2e tests and watch them pass**

Run: `npx playwright test tests/e2e/login.spec.ts`
Expected: PASS (5 tests).

- [ ] **Step 6: Run typecheck and lint**

Run: `npm run typecheck` then `npm run lint`
Expected: exit 0 each; no new lint warnings in `src/`.

- [ ] **Step 7: Commit**

```bash
git add src/app/login/LoginForm.tsx src/app/login/page.tsx tests/e2e/login.spec.ts
git commit -m "rebuild the sign-in page as a split panel with a safe guest exit"
```

---

### Task 5: Log the deviation and run every gate

**Files:**
- Modify: `docs/build/DEVIATIONS.md`, `docs/build/PROGRESS.md`

**Interfaces:**
- Consumes: the ids and behaviour from Task 4.
- Produces: no code; a green gate record.

- [ ] **Step 1: Log the deviation**

Add a `## Sign-in page — no mockup` section to `docs/build/DEVIATIONS.md` stating: the page has no mockup in `design/`, it reuses home/result tokens, the guest link now falls back to `/` for `/dashboard/*` and `/login*` targets (bug fix), and already-signed-in visitors are redirected.

- [ ] **Step 2: Record the step**

Add a `### Sign-in page redesign · <date>` bullet to `docs/build/PROGRESS.md` listing the files and the gate results from Step 3.

- [ ] **Step 3: Run the full gate set**

Run, in order:

```bash
npm run typecheck
npm run lint
npm run test
$env:NEXT_BUILD_CONCURRENCY='1'; npm run build
$env:PLAYWRIGHT_PRODUCTION='1'; npx playwright test tests/e2e/login.spec.ts
$env:PLAYWRIGHT_PRODUCTION='1'; npm run parity
$env:PLAYWRIGHT_PRODUCTION='1'; npx playwright test tests/visual -g "visual: home"
```

Expected: typecheck 0, lint 0 errors, `test` green except the known `tests/integration/attempts.test.ts` failures when no local Postgres is running (report them by name), build 0, login e2e 5 passed, parity 3 passed + 1 skipped, home visual only the pre-existing hero/exams band height mismatches.

- [ ] **Step 4: Capture screenshots**

Save 1440×900 and 390×844, light and dark, to `qa-audit/evidence/login-review/` (`after-{viewport}-{theme}.png`).

- [ ] **Step 5: Commit**

```bash
git add docs/build/DEVIATIONS.md docs/build/PROGRESS.md
git commit -m "log the sign-in page redesign and its verification"
```

---

## Notes for the executor

- The working tree already carries one uncommitted owner-requested change (`HomeHeader.tsx` `Start Free Mock` → `Sign In`, plus its parity ignore and deviation entry). Leave it in place; do not revert it, and do not `git add -A`.
- A production `next start` server may already hold port 3000. Stop it before the Playwright dev-server run and restart it after the final build.
- Only the tracked files named in the tasks are touched; `qa-audit/` stays untracked.
