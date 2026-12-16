# Student Portal Phase 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Build panel 8 (Profile & Settings) of the owner's showcase board: `/dashboard/profile/` and the retained `/dashboard/settings/` route sharing a four-tab Profile & Settings shell, with a Profile rail entry.

**Architecture:** Pure helpers in `src/lib/profile.ts` and `src/lib/theme.ts` feed one client component (`src/components/dashboard/ProfileSettings.tsx`). `loadDashboard('profile' | 'settings', tab)` loads profile fields + exact attempt count + auth email; tab navigation uses `?tab=` server-rendered Links like Progress & Analytics. All writes go through the existing `PATCH/DELETE /api/profile/` routes. No new dependencies, API routes, or migrations.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3.4, zod, lucide-react, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-student-portal-phase3-design.md`

## Global Constraints

- All visible copy goes through `dashboardCopy` in `src/lib/i18n.ts`, EN + HI; no hard-coded strings in components.
- Strict TypeScript: no `any`, no `@ts-ignore`, no non-null `!` on external data.
- No new dependencies, no new API routes, no DB migrations, no DB writes except existing profile save/delete APIs.
- Dashboard routes stay `noindex` (`src/app/dashboard/layout.tsx`) and middleware-protected (`/dashboard/:path*`).
- Real data only: member-since from `profiles.created_at`, attempts from an exact head count, email from the authenticated user, role from `profiles.role`. No sample mobile number, dates or counts.
- 44 px minimum touch targets; visible focus; `aria-current="page"` on active rail/tab item; `role="radiogroup"`/`role="radio"`/`aria-checked` for Appearance theme options.
- Dark mode only through existing tokens/classes remapped in `src/app/theme.css`; no new CSS file.
- Every DB query stays sequential.
- Never stage `qa-audit/`; never push or deploy.

## Review Focus

- Saving the Profile tab's Preferred Language must persist via `PATCH /api/profile/` and update the visible UI language without leaving a stale override → `onLangChange` callback + controlled/default select.
- `PATCH /api/profile/` payload must never include `role`, `email`, or `created_at` → only explicit allow-listed fields sent.
- Invalid `?tab=` values must fall back to the route default (Profile for `/dashboard/profile/`, Exam Preferences for `/dashboard/settings/`) and unauthenticated redirects must preserve the target URL with its tab.
- Appearance must keep the existing `ThemeSwitch` behavior intact and stay in sync with `html[data-theme]`.

---

### Task 1: Profile helpers, route constant, theme helper

**Files:**
- Create: `src/lib/profile.ts`
- Create: `src/lib/theme.ts`
- Modify: `src/config/routes.ts` (add `dashboardProfile: '/dashboard/profile/'`)
- Test: `tests/unit/profile.test.ts`, `tests/unit/theme.test.ts`

**Interfaces:**
- `PROFILE_TABS = ['profile', 'exam-preferences', 'notifications', 'appearance'] as const`, `ProfileTab`
- `resolveProfileTab(value: string | string[] | undefined | null, fallback?: ProfileTab): ProfileTab`
- `profileTabHref(tab: ProfileTab, base?: string, defaultTab?: ProfileTab): string`
- `formatMemberSince(iso: string, lang: Lang): string` — `Asia/Kolkata`, `en-IN`/`hi-IN`, `day numeric, month short, year numeric`; invalid date → `'—'`
- `profileInitial(displayName: string | null | undefined, email?: string | null): string` — first letter/number of trimmed display name or email, uppercased; `'U'` fallback
- `ProfileSettingsProfile` type for the client component (`display_name, state, category, target_exam_slug, preferred_lang, part_d_choice, created_at, role`)
- `THEME_PREFERENCES = ['system', 'light', 'dark'] as const`, `ThemePreference`, `parseThemePreference(value: unknown): ThemePreference`, `setThemePreference(preference: ThemePreference): void`

**Rules pinned:** `formatMemberSince('2023-11-16T10:00:00Z','en') === '16 Nov 2023'`; `'2023-11-16T20:00:00Z'` rolls over to `17 Nov 2023` in IST; `hi` uses Devanagari month (`16 नव॰ 2023`). `profileInitial('Rajpal Kumar') === 'R'`; empty name falls back to email first letter; both empty → `'U'`; Devanagari initial preserved. `profileTabHref` omits `?tab=` when tab equals the base default (`/dashboard/profile/` for profile; `/dashboard/settings/` for settings with default `exam-preferences`).

- [x] **Step 1:** Write failing tests `tests/unit/profile.test.ts` and `tests/unit/theme.test.ts`.
- [x] **Step 2:** Run `npx vitest run tests/unit/profile.test.ts tests/unit/theme.test.ts` (expect module-not-found).
- [x] **Step 3:** Implement `src/lib/profile.ts`, `src/lib/theme.ts`, add `dashboardProfile` to `ROUTES`.
- [x] **Step 4:** Re-run tests + `npm run typecheck`; commit explicit paths.

### Task 2: EN + HI copy

**Files:**
- Modify: `src/lib/i18n.ts` (`dashboardCopy.en`, `dashboardCopy.hi`)
- Modify: `tests/unit/dashboard-copy.test.ts`

**New keys:** `profileSettingsTitle`, `profileSettingsIntro`, `profile`, `profileTabs`, `examPreferences`, `notifications`, `appearance`, `editProfile`, `fullName`, `emailAddress`, `emailNote`, `saveChanges`, `memberSince`, `profileRoleStudent`, `profileRoleAdmin`, `account`, `notificationsEmpty`, `appearanceTheme`, `appearanceIntro`, `themeSystem`, `themeLight`, `themeDark`, `appearanceLanguageNote`. Update values: `preferred_lang` EN → "Preferred Language"; `target_exam_slug` EN → "Target Exam".

- [x] **Step 1:** Add new keys to `dashboard-copy.test.ts` `newKeys`, run test (RED).
- [x] **Step 2:** Add English + Hindi copy (parity test green).
- [x] **Step 3:** Run `npx vitest run tests/unit/dashboard-copy.test.ts`; commit explicit paths.

### Task 3: ProfileSettings components

**Files:**
- Create: `src/components/dashboard/ProfileSettings.tsx` (exports `ProfileSettings`, `ProfileTabPanel`, `ExamPreferencesPanel`, `NotificationsPanel`, `AppearancePanel` for tests)
- Modify: `src/components/ThemeSwitch.tsx` (reuse `parseThemePreference`/`setThemePreference`)
- Test: `tests/unit/dashboard.test.ts` (SSR tests for each tab)

**Behavior:**
- `ProfileSettings` props: `{ profile: ProfileSettingsProfile; tab: ProfileTab; attemptCount: number; email: string | null; base: string; defaultTab: ProfileTab; lang: Lang; onLangChange?: (lang: Lang) => void }`.
- Heading `h1` `profileSettingsTitle`, intro `profileSettingsIntro`; tab nav `aria-label={c.profileTabs}` with four Links from `profileTabHref(tab, base, defaultTab)` and `aria-current="page"` on active.
- `Profile` panel: two-column card grid (summary card + Edit Profile card) + Account card. Edit Profile form fields: `#profile-name` (`display_name`), `#profile-email` (readOnly, `aria-describedby`), `#profile-language` (`preferred_lang`), submit "Save Changes"; `PATCH /api/profile/` with `{ display_name: trimmed || null, preferred_lang }`; on success `router.refresh()`, status `role="status"` "Saved", and `onLangChange?.(preferred)`. Delete button uses `window.confirm(c.confirm)` and `DELETE /api/profile/ { confirm: true }`.
- `ExamPreferencesPanel`: form with `target_exam_slug` (EXAM_HUBS + "—"), `category` (UR/OBC/EWS/SC/ST + "—"), `state` (maxLength 60), `part_d_choice` (Hindi/English + "—"); submit sends trimmed values with empty → `null` via `PATCH /api/profile/`; Save Changes + status.
- `NotificationsPanel`: heading + `BellOff` icon + `notificationsEmpty`.
- `AppearancePanel`: `role="radiogroup"` labelled `appearanceTheme`; three `role="radio"` buttons for System/Light/Dark reading `document.documentElement.dataset.preference` via `useSyncExternalStore` on `omt:appearance`, clicking calls `setThemePreference`; note `appearanceLanguageNote` with Link to profile tab.

- [x] **Step 1:** Add failing SSR tests to `tests/unit/dashboard.test.ts` (mock `next/navigation` already present).
- [x] **Step 2:** Run `npx vitest run tests/unit/dashboard.test.ts` (RED).
- [x] **Step 3:** Implement `ProfileSettings.tsx`; refactor `ThemeSwitch.tsx` to use the shared theme helper.
- [x] **Step 4:** Run `npx vitest run tests/unit/dashboard.test.ts`; commit explicit paths.

### Task 4: Data loader, pages, shell, links

**Files:**
- Modify: `src/server/dashboard-pages.ts` (profile schema with `created_at, role`; `'profile'` view; `tab`, `attemptCount`, `email`; second arg `tab`)
- Create: `src/app/dashboard/profile/page.tsx`
- Modify: `src/app/dashboard/settings/page.tsx`
- Modify: `src/components/dashboard/Dashboard.tsx` (remove old Settings/useSave; render `ProfileSettings` for profile/settings)
- Modify: `src/components/dashboard/DashboardSidebar.tsx` (Profile rail item with `UserRound` icon, mobile pill; `profile` active href)
- Modify: `src/components/dashboard/Overview.tsx`, `src/components/dashboard/ProgressOverview.tsx` (exam links → `profileTabHref('exam-preferences')`)
- Modify: `tests/unit/dashboard.test.ts` (update `ProgressOverview` href expectation)

- [x] **Step 1:** Update `ProgressOverview` test expectation first; run RED.
- [x] **Step 2:** Implement loader/pages/shell/sidebar/links.
- [x] **Step 3:** Run `npm run typecheck`, `npx vitest run tests/unit/dashboard.test.ts`; commit explicit paths.

### Task 5: E2E/audit coverage, docs, preview

**Files:**
- Modify: `tests/e2e/dashboard.spec.ts` (add `ROUTES.dashboardProfile`; fixture `created_at`/`role`; HEAD count `Content-Range`; assertions for profile/settings tabs)
- Modify: `tests/audit/site-ui.spec.ts` (add `ROUTES.dashboardProfile`)
- Modify: `docs/build/DEVIATIONS.md`, `docs/build/PROGRESS.md`
- Local-only: extend `qa-audit/tools/fake-supabase.mjs` (profile fields + HEAD count), add `qa-audit/tools/dashboard-phase3-preview.mjs`, screenshots in `qa-audit/evidence/dashboard-phase3/`.

**Checks:** `npm run typecheck` 0; `npm run lint` 0 errors; `npx vitest run tests/unit` all pass (DB-less full `npm run test` has the 6 pre-existing `tests/integration/attempts.test.ts` failures); `NEXT_BUILD_CONCURRENCY=1 npm run build` 0 with `/dashboard/profile` + `/dashboard/settings` dynamic; repeated Playwright preview report with `failures: []` at 1440×900, 390×844 light/dark and 360×800 Hindi; commit docs/tests explicit paths.

- [x] **Step 1:** Update E2E and audit tests; `npx playwright test --list` exits 0.
- [x] **Step 2:** Run gates; run local preview; fix any failures.
- [x] **Step 3:** Append PROGRESS + DEVIATIONS entries, tick plan boxes, commit explicit paths.
