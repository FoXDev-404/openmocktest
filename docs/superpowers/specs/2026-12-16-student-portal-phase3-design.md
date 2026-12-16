# Student portal — Phase 3: Profile & Settings

Date: 2026-12-16
Source of truth: `C:\Users\rajpa\Downloads\OpenMockTest.com UI Showcase Board.png` panel 8 (Profile & Settings), plus the shared rail.
Builds on: `docs/superpowers/specs/2026-12-16-student-portal-phase2-design.md`.
Owner approved moving to Phase 3 on 2026-12-16.

## Intent

Phase 1–2 delivered the portal shell, Dashboard, My Tests, Bookmarks, and Progress & Analytics. Phase 3 replaces the old six-field Settings form with the showcase's **Profile & Settings** page: a profile summary card, an Edit Profile card, and four tabs (Profile, Exam Preferences, Notifications, Appearance), with the rail gaining a **Profile** entry.

## Scope

1. **Rail:** add `Profile` between `Reports` and `Settings` on the desktop rail and the mobile pill row (matching panel 8: Home, Dashboard, My Tests, Bookmarks, PYQs, Reports, Profile, Settings, Log out).
2. **Profile & Settings page** with the mockup heading "Profile & Settings" and subtitle "Manage your profile, exam preferences and app settings.", and four deep-linkable tabs:
   - `Profile` (default on `/dashboard/profile/`): summary card (single-letter avatar, display name, role label, Member Since, Tests Attempted) + "Edit Profile" card (Full Name, Email Address, Preferred Language, Save Changes) + Account card with the existing delete-account action.
   - `Exam Preferences`: target exam, category, state, Part D; saves through `PATCH /api/profile/`.
   - `Notifications`: honest informational panel (the app sends no email/SMS/push notifications; no fake toggles).
   - `Appearance`: real theme picker (System / Light / Dark) using the existing `omt:theme` + `omt:set-theme` mechanism, plus a note/link to the Profile tab for language.
3. **Routes:**
   - `ROUTES.dashboardProfile = '/dashboard/profile/'` (new canonical page, Profile active in the rail).
   - `ROUTES.settings = '/dashboard/settings/'` stays as a second entry to the same Profile & Settings shell, defaulting to the `Exam Preferences` tab, with `Settings` active in the rail. Both routes support `?tab=profile|exam-preferences|notifications|appearance`; tab links stay on the current base route so the rail highlight is stable. Invalid values fall back to the route default.
   - "Choose exam" / "Change exam" links in `Overview` and `ProgressOverview` now go to `/dashboard/profile/?tab=exam-preferences`.
4. **Data:** extend the profile row read to include `created_at` and `role`; add `email` from the authenticated Supabase user; count all attempts with a `head: true, count: 'exact'` query. No schema changes, no new API routes, no new dependencies.

## Non-goals

- No mobile number field, no avatar upload, no auth-email change flow: none are backed by the schema or APIs (mobile/photo would need migrations + verification).
- No notifications backend or fake preference toggles.
- No server-side appearance preference; theme stays a per-device `localStorage` preference.
- PYQ listing reskin (Phase 4) and Result tabs (Phase 5) remain out of scope.

## Approaches

- **A (chosen):** server-rendered `/dashboard/profile/` page with `?tab=` Links (same pattern as Progress & Analytics); forms are client components that submit to the existing `PATCH /api/profile/` and call `router.refresh()`. Pure helpers for tab resolution/hrefs, initials, member-since date and theme parsing live in `src/lib/`.
- **B (rejected):** keep `/dashboard/settings/` as the only route and point the Profile rail item at `?tab=profile` — query-based active state is awkward, and `/dashboard/settings/` losing its own route breaks existing links/tests.
- **C (rejected):** client-side tab state without `?tab=` — tabs would not be deep-linkable or reload-safe.

## Data

- `loadDashboard` selects `display_name,state,category,target_exam_slug,preferred_lang,part_d_choice,created_at,role` from `profiles` for the signed-in user and parses with a dedicated `profileRowSchema` (`z.enum` for `preferred_lang`, `role`, etc.).
- For `profile` and `settings` views:
  - Resolve the active tab via `resolveProfileTab(searchParams.tab, defaultTab)` — default `profile` for `/dashboard/profile/`, `exam-preferences` for `/dashboard/settings/`.
  - Count attempts with `supabase.from('test_attempts').select('id', { count: 'exact', head: true }).eq('user_id', user.id)`; `attemptCount = count ?? 0`; throw on error.
  - Return `{ view, profile, tab, attemptCount, email: user.email ?? null }`.
- No writes in the loader. All profile updates keep using `PATCH /api/profile/` (`profilePatchSchema`; never writes `role`) and account deletion keeps using `DELETE /api/profile/` with `{ confirm: true }`.

### Tab content rules

**Profile**
- Summary card: avatar shows a single uppercase initial from `display_name`, falling back to `email`, then `U`; display name falls back to `learner` copy; role label is "Student" for `role = 'user'` and "Admin" for `role = 'admin'`; "Member Since" formats `created_at` in `Asia/Kolkata` (`16 Nov 2023` / `16 नव॰ 2023`); "Tests Attempted" shows `attemptCount`.
- Edit Profile form: Full Name (`name="display_name"`, `maxLength=80`, empty → `null`), Email Address (`readOnly`, from the auth user, with helper note "This is your Google sign-in email."), Preferred Language (`en`/`hi` select), Save Changes. Payload `{ display_name, preferred_lang }` via `PATCH /api/profile/`. On success show `Saved`, refresh, and update the dashboard UI language to the saved preference.
- Mobile Number from the mockup is omitted (logged deviation).
- Account card keeps "Delete my account and data" with the existing confirmation text and `DELETE /api/profile/ { confirm: true }`, then `window.location.replace('/')`.

**Exam Preferences**
- Fields: Target Exam (`target_exam_slug`, options from `EXAM_HUBS` plus an empty "—" option), Category (`category`, UR/OBC/EWS/SC/ST plus "—"), State (`state`, text, `maxLength=60`), Part D (`part_d_choice`, Hindi/English plus "—").
- Save Changes normalises trimmed values and empty strings to `null`, then `PATCH /api/profile/` with those four fields.

**Notifications**
- Informational card only: title + a statement that OpenMockTest sends no email, SMS or push notifications and that results/bookmarks/progress live in the dashboard. No fake switches.

**Appearance**
- `Theme` radiogroup with three options: System, Light, Dark. Selecting one dispatches the existing `omt:set-theme` event and writes `localStorage['omt:theme']` (same behavior as the header `ThemeSwitch`, which is refactored to share `setThemePreference`). The active option reflects `document.documentElement.dataset.preference` and re-renders on `omt:appearance`.
- A sentence with a link to the Profile tab noting preferred language is set in the profile.

## Copy and tests

- All new visible strings go to `dashboardCopy` (`src/lib/i18n.ts`) with matching EN + HI keys:
  - `profileSettingsTitle`, `profileSettingsIntro`, `profile`, `profileTabs`, `examPreferences`, `notifications`, `appearance`, `editProfile`, `fullName`, `emailAddress`, `emailNote`, `saveChanges`, `memberSince`, `profileRoleStudent`, `profileRoleAdmin`, `account`, `notificationsEmpty`, `appearanceTheme`, `appearanceIntro`, `themeSystem`, `themeLight`, `themeDark`, `appearanceLanguageNote`.
  - Update existing labels used by the new page: `preferred_lang` → "Preferred Language" / "पसंदीदा भाषा"; `target_exam_slug` → "Target Exam" / "लक्षित परीक्षा"; `testsAttempted` title case already from Phase 2.
- TDD unit tests (RED first):
  - `tests/unit/profile.test.ts`: `resolveProfileTab` (undefined, invalid, array, valid), `profileTabHref` (profile/settings bases and defaults), `formatMemberSince` (en/hi, IST day rollover, invalid → `—`), `profileInitial` (name, email fallback, whitespace, Devanagari, empty → `U`).
  - `tests/unit/theme.test.ts`: `parseThemePreference` (`system`/`light`/`dark`, invalid/null/undefined → `system`).
  - `tests/unit/dashboard-copy.test.ts`: add new keys to parity/translation check.
  - `tests/unit/dashboard.test.ts`: SSR of `ProfileSettings` for each tab: heading/tabs/aria-current, summary values (member date, attempt count, role), readOnly email, form field names/defaults, notifications copy, appearance radio group, account delete control; update the `ProgressOverview` href expectation from `/dashboard/settings` to `/dashboard/profile?tab=exam-preferences`; test `AppearanceTab` initial state and labels.
- E2E `tests/e2e/dashboard.spec.ts`:
  - Add `ROUTES.dashboardProfile` to protected paths; add `created_at`/`role` to fixture profile; handle `HEAD` count responses with `Content-Range`.
  - Assert `/dashboard/profile/` shows "Profile & Settings", four tabs, active Profile tab, member date, attempts count, readOnly email; `/dashboard/settings/` shows the same shell with Exam Preferences active; tabs link correctly; all routes still `noindex`.
- `tests/audit/site-ui.spec.ts`: add `ROUTES.dashboardProfile` to the route list (guest redirect checks apply automatically).

## Verification

`npm run typecheck`, `npm run lint` (0 errors), `npx vitest run tests/unit`, `NEXT_BUILD_CONCURRENCY=1 npm run build` (dynamic `/dashboard/profile/` and `/dashboard/settings/` routes present), production/dev local preview against untracked `qa-audit/tools/fake-supabase.mjs` extended with profile fields + HEAD count, intercepting `PATCH/DELETE /api/profile/` in Playwright:
- 1440×900, 390×844, 360×800; light + dark; English + Hindi.
- Profile tab summary/edit form/save payload; Exam Preferences save payload; Notifications copy; Appearance theme click changes `html[data-theme]` and `localStorage['omt:theme']`.
- Zero horizontal overflow, zero page errors. Screenshots in `qa-audit/evidence/dashboard-phase3/`.

## Deviations to log in `docs/build/DEVIATIONS.md`

- Panel 8 is an image-only mockup (no `design/` HTML), so parity/visual harnesses do not cover it.
- Mobile Number is omitted (no column/API; would require a migration + verification flow).
- Email Address is read-only (auth email, cannot be changed through profile API).
- Role label derives from `profiles.role` (`Student`/`Admin`), not a hard-coded "Student".
- Delete-account card and email helper note are additions not shown in the mockup; existing deletion functionality is retained.
- Notifications tab is informational because no notification system or preference storage exists; no fake toggles.
- Appearance tab implements the real per-device theme preference only; no server-stored appearance.
- `/dashboard/settings/` remains as a second route to the same Profile & Settings shell (defaults to Exam Preferences, Settings highlighted); `/dashboard/profile/` defaults to Profile.
- Tabs use `?tab=` Links on the current base route; both routes are `noindex` via `/dashboard/layout.tsx` and middleware-protected.
