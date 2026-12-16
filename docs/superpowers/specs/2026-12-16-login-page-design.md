# Sign-in page redesign — design

Date: 16 December 2026 · Owner request: "Ek badhiya sign in page banao" → direction A (split panel) approved.

## Intent

The current `/login/` is a single 384 px card with one button on an otherwise empty page. It does not look like the rest of the site and never says why an account is useful. Replace it with a split-panel page: a branded navy panel that explains the four things an account actually adds, and a focused white card that performs the sign-in.

## Why now

- The owner asked for it on 16 December 2026 after the header CTA was changed to `Sign In`.
- Two defects surfaced while reviewing the page: the guest link re-enters the protected route it came from, and a signed-in visitor still sees the form.

## Goals

1. The page reads as part of OpenMockTest (same tokens, type and navy/blue palette as home and result).
2. Above the fold it answers "why sign in?" with concrete, true benefits — no invented stats or testimonials.
3. Signing in stays one click (Google OAuth, existing flow); leaving as a guest stays one click and never dead-ends.
4. Full EN / हिंदी parity, light and dark modes, 360 px to 1440 px, WCAG AA contrast and 44 px touch targets.
5. Already-authenticated visitors land on `next` instead of seeing a form they cannot use.

## Non-goals

- No new auth providers, no email/password, no magic links, no password reset (Google only, as today).
- No changes to Supabase config, RLS, API routes or middleware.
- No ad slots (this route is `noindex`), no analytics, no A/B framework.
- No testimonials, seat counts, or "trusted by N aspirants" numbers — the repo forbids fake data.

## Anti-goals

- Anything that reads as a paywall or a mandatory gate. Guest-first is a product rule.
- A marketing landing page (that was direction C, rejected as overkill).

## Constraints

- Tailwind 3.4 with the existing CSS variables (`--site-navy`, `--site-brand`, `--site-canvas`, `--site-surface`, …) and the `.site-card` / `.site-button` / `.site-button-secondary` classes.
- `theme.css` remaps Tailwind classes for `html[data-theme="dark"]`; use remapped classes rather than raw hex so dark mode keeps working.
- Dependencies stay as pinned; `lucide-react` is already available for the benefit icons.
- Every visible string comes from `src/lib/i18n.ts` with both `en` and `hi` values (`hi: Dictionary` makes a missing key a type error).
- `metadata.robots` stays `noindex, follow: false`; routes come from `src/config/routes.ts`; `next` is sanitized by `safeNext`.
- No mockup exists for this page in `design/` — it borrows home/result tokens and must be logged as "no mockup" in `docs/build/DEVIATIONS.md`.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | Split panel: navy benefit panel + white auth card | Premium and self-explanatory; ~120 lines of markup | **Chosen by owner** |
| B | Single centered card with benefits inside | Fastest, least visual weight | Rejected: still looks like a form |
| C | Full landing page with hero, sections and FAQ | Strongest pitch, slowest and wrong for a utility page | Rejected: overkill |

## Design

### Layout

`/login/` keeps the shared `ResultHeader` (nav, EN/हिंदी, theme switch) and `ResultFooter`.

- Desktop (≥1024 px): `<main class="max-w-5xl">` centered, page grid `lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]`, one rounded container with `overflow-hidden`, `shadow-xl`.
  - Left `aside#login-panel`: navy gradient (`bg-[var(--site-navy)]` → `slate-900`), white text, logo mark + wordmark, kicker, headline, lead line, four benefit rows (icon tile + label), trust line at the bottom, faint grid/dot texture via CSS only.
  - Right `section#sign-in`: `bg-white`, h1, help line, Google button with the multicolor Google mark, busy/error states, divider, full-width secondary "Continue as a guest", one-line note that guest scores stay on the device.
- Mobile (<1024 px): the panel stacks above the card and compresses to the logo + headline + lead + benefits in a 2-column grid; the card follows. Nothing is hidden that carries meaning.

### Content (9 new i18n keys, EN + HI)

| Key | EN |
|---|---|
| `loginPanelKicker` | OPTIONAL ACCOUNT |
| `loginPanelTitle` | Keep your prep in one place. |
| `loginPanelLead` | Signing in is optional. Every mock, PYQ and drill stays free without an account. |
| `loginBenefitHistory` | Saved attempt history |
| `loginBenefitSync` | Guest attempts sync to your account |
| `loginBenefitCompare` | Re-attempt comparison |
| `loginBenefitBookmarks` | Bookmarks with your own notes |
| `loginTrust` | No OTP • No spam calls • Google sign-in only |
| `loginGuestNote` | Guest scores stay on this device until you sign in. |

Reused unchanged: `navSignIn` (h1), `loginHelp` (sub-line), `loginGoogle`, `loginBusy`, `loginError`, `loginGuest`.

### Behaviour

1. **Guest link fix.** New pure helper `guestHrefFor(next)` in `src/lib/login.ts`: `safeNext(next)`, but if the result is `/login…` it becomes `/`, and if it starts with `/dashboard` it becomes `/` — those are the routes middleware sends back to `/login/`, which is the loop observed today. The form uses it for the guest action.
2. **Signed-in redirect.** `page.tsx` reads the session with the existing `serverClient()` (server-only, cookies) and `redirect(safeNext(params.next))` when `auth.getUser()` returns a user. No extra client fetch, no flash of the form.
3. **Sign-in.** Unchanged OAuth call: `signInWithOAuth({ provider: 'google', redirectTo: <origin>/auth/callback/?next=… })`; busy state disables the button and announces via `aria-busy`; failure shows `role="alert"` with `loginError`.
4. **Language.** The header's EN/हिंदी toggle drives a single `lang` state; the wrapper carries `lang={lang}` so Devanagari renders with the right font.
5. **Ids and a11y.** Keep `#sign-in`, `#login-title`. One `h1`, `<main>` landmark, panel as `<aside aria-labelledby>`, benefit list as `<ul>`; focus-visible rings; 44 px minimum targets on mobile; contrast ≥ 4.5:1 (white on `--site-navy`, `slate-600` on white).

### Files

| File | Change |
|---|---|
| `src/app/login/page.tsx` | Signed-in redirect, keep metadata |
| `src/app/login/LoginForm.tsx` | New split-panel layout and guest action |
| `src/lib/login.ts` | `guestHrefFor` helper |
| `src/lib/i18n.ts` | 8 keys in `en`, 8 in `hi` |
| `tests/unit/login-redirects.test.ts` | Guest-href and safe-`next` cases |
| `tests/e2e/login.spec.ts` | 1440/390 layout, EN/HI switch, guest href, noindex, no overflow |
| `docs/build/DEVIATIONS.md`, `docs/build/PROGRESS.md` | "No mockup" entry, guest-link fix, gates |

### Verification

`npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` (`NEXT_BUILD_CONCURRENCY=1`), `npx playwright test tests/e2e/login.spec.ts` against the production build, `npm run parity` (must stay 3 passed / 1 skipped) and `visual: home`. Screenshots: 1440×900 and 390×844, light and dark, saved under `qa-audit/evidence/login-review/`.

## Left to the builder

- Exact spacing, icon choices from `lucide-react`, and the decorative texture treatment.
- Hindi wording refinements inside the keys above (keep them short enough for 360 px).
- Whether the mobile panel shows all four benefits or scrolls them — default: show all four in two columns.
