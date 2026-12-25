'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FormEvent, KeyboardEvent } from 'react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { BellOff, CalendarDays, Monitor, Moon, Sun, Target } from 'lucide-react';
import { useConfirmDialog } from '@/components/ConfirmDialog';
import { FormFeedback } from '@/components/FormFeedback';
import { INDIAN_STATES, isIndianState } from '@/config/indian-states';
import { API_ROUTES, ROUTES } from '@/config/routes';
import { EXAM_HUBS } from '@/config/exams';
import { profileTabs, studentClasses, type Layout } from '@/lib/page-builder';
import { dashboardCopy } from '@/lib/i18n';
import {
  formatMemberSince,
  profileInitial,
  profileTabHref,
  type ProfileSettingsProfile,
  type ProfileTab,
} from '@/lib/profile';
import { parseThemePreference, setThemePreference, type ThemePreference } from '@/lib/theme';
import type { Lang } from '@/types/domain';

const field = 'mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal text-slate-900';
const primaryButton = 'site-button inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm font-bold disabled:opacity-50';

const TAB_COPY = {
  profile: 'profile',
  'exam-preferences': 'examPreferences',
  notifications: 'notifications',
  appearance: 'appearance',
} as const satisfies Record<ProfileTab, keyof typeof dashboardCopy.en>;

type SaveMessage = 'saved' | 'error' | null;

async function responseOk(response: Response): Promise<boolean> {
  if (!response.ok) return false;
  const payload: unknown = await response.json().catch(() => null);
  return typeof payload === 'object' && payload !== null && 'ok' in payload && payload.ok === true;
}

function useProfileSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<SaveMessage>(null);
  const [accountMessage, setAccountMessage] = useState<SaveMessage>(null);

  async function patchProfile(body: Record<string, string | null>): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(API_ROUTES.profile, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!(await responseOk(response))) throw new Error();
      setMessage('saved');
      router.refresh();
      return true;
    } catch {
      setMessage('error');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount(): Promise<void> {
    setBusy(true);
    setAccountMessage(null);
    let deleted = false;
    try {
      const response = await fetch(API_ROUTES.profile, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true }),
      });
      if (!(await responseOk(response))) throw new Error();
      deleted = true;
    } catch {
      setAccountMessage('error');
    } finally {
      setBusy(false);
    }
    if (deleted) window.location.replace(ROUTES.home);
  }

  return { busy, message, accountMessage, patchProfile, deleteAccount };
}

function statusText(message: SaveMessage, lang: Lang): string {
  return message ? dashboardCopy[lang][message] : '';
}

export type ProfileSettingsProps = {
  layout?: Layout;
  profile: ProfileSettingsProfile;
  tab: ProfileTab;
  attemptCount: number;
  email: string | null;
  base: string;
  defaultTab: ProfileTab;
  lang: Lang;
  onLangChange?: (lang: Lang) => void;
};

export function ProfileSettings({
  layout,
  profile,
  tab,
  attemptCount,
  email,
  base,
  defaultTab,
  lang,
  onLangChange,
}: ProfileSettingsProps) {
  const c = dashboardCopy[lang];
  const profileHref = profileTabHref('profile', base, defaultTab);
  return (
    <div className={studentClasses(layout?.studentStyle)}>
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{c.profileSettingsTitle}</h1>
        <p className="mt-1 text-slate-600">{c.profileSettingsIntro}</p>
      </div>
      <nav aria-label={c.profileTabs} id="profile-tabs">
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 sm:grid-cols-4">
          {profileTabs(layout).map((item) => {
            const active = item === tab;
            return (
              <Link
                key={item}
                href={profileTabHref(item, base, defaultTab)}
                aria-current={active ? 'page' : undefined}
                className={
                  active
                    ? 'flex min-h-[44px] items-center justify-center rounded-xl border-b-[3px] border-site-link bg-site-surface px-3 py-2 text-center text-sm font-bold text-site-link shadow-sm'
                    : 'flex min-h-[44px] items-center justify-center rounded-xl border-b-[3px] border-transparent px-3 py-2 text-center text-sm font-semibold text-site-muted hover:bg-site-surface-hover hover:text-site-ink'
                }
              >
                {c[TAB_COPY[item]]}
              </Link>
            );
          })}
        </div>
      </nav>
      {tab === 'profile' && (
        <ProfileTabPanel
          profile={profile}
          attemptCount={attemptCount}
          email={email}
          lang={lang}
          onLangChange={onLangChange}
        />
      )}
      {tab === 'exam-preferences' && <ExamPreferencesPanel profile={profile} lang={lang} />}
      {tab === 'notifications' && <NotificationsPanel lang={lang} />}
      {tab === 'appearance' && <AppearancePanel lang={lang} profileHref={profileHref} />}
    </div>
  );
}

export function ProfileTabPanel({
  profile,
  attemptCount,
  email,
  lang,
  onLangChange,
}: {
  profile: ProfileSettingsProfile;
  attemptCount: number;
  email: string | null;
  lang: Lang;
  onLangChange?: (lang: Lang) => void;
}) {
  const c = dashboardCopy[lang];
  const { busy, message, accountMessage, patchProfile, deleteAccount } = useProfileSave();
  const { confirm, dialog: confirmDialog } = useConfirmDialog(lang);
  const name = profile.display_name?.trim() || c.learner;
  const role = profile.role === 'admin' ? c.profileRoleAdmin : c.profileRoleStudent;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const displayName = String(data.get('display_name') ?? '').trim();
    const preferred: Lang = String(data.get('preferred_lang') ?? '') === 'hi' ? 'hi' : 'en';
    const ok = await patchProfile({ display_name: displayName || null, preferred_lang: preferred });
    if (ok) onLangChange?.(preferred);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section aria-label={c.profile} className="site-card flex flex-col items-center p-6 text-center">
          <span
            aria-hidden="true"
            className="grid h-24 w-24 place-items-center rounded-full bg-blue-600 text-4xl font-extrabold text-white shadow-sm"
          >
            {profileInitial(profile.display_name, email)}
          </span>
          <h2 className="mt-4 text-xl font-extrabold text-slate-900">{name}</h2>
          <p className="mt-1 text-sm font-semibold text-slate-600">{role}</p>
          <dl className="mt-6 w-full space-y-3 text-left">
            <div className="flex items-center gap-3 rounded-2xl bg-blue-50 px-4 py-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-blue-600">
                <CalendarDays className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <dt className="text-xs font-semibold text-slate-600">{c.memberSince}</dt>
                <dd className="text-base font-extrabold text-slate-900">
                  {formatMemberSince(profile.created_at, lang)}
                </dd>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-blue-50 px-4 py-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-blue-600">
                <Target className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <dt className="text-xs font-semibold text-slate-600">{c.testsAttempted}</dt>
                <dd className="text-base font-extrabold text-slate-900">{attemptCount}</dd>
              </div>
            </div>
          </dl>
        </section>
        <section aria-labelledby="profile-edit-heading" className="site-card p-6">
          <h2 id="profile-edit-heading" className="text-lg font-extrabold text-slate-900">
            {c.editProfile}
          </h2>
          <form className="mt-5 space-y-4 text-sm font-bold" onSubmit={handleSubmit}>
            <label className="block">
              <span>{c.fullName}</span>
              <input
                id="profile-name"
                className={field}
                name="display_name"
                maxLength={80}
                autoComplete="name"
                defaultValue={profile.display_name ?? ''}
              />
            </label>
            <label className="block">
              <span>{c.emailAddress}</span>
              <input
                id="profile-email"
                className={`${field} cursor-not-allowed opacity-80`}
                name="email"
                type="email"
                value={email ?? ''}
                readOnly
                aria-describedby="profile-email-note"
              />
            </label>
            <p id="profile-email-note" className="-mt-2 text-xs font-normal text-slate-600">
              {c.emailNote}
            </p>
            <label className="block">
              <span>{c.preferred_lang}</span>
              <select
                id="profile-language"
                className={field}
                name="preferred_lang"
                defaultValue={profile.preferred_lang}
              >
                <option value="en">{c.english}</option>
                <option value="hi">{c.hindi}</option>
              </select>
            </label>
            <button id="profile-save" disabled={busy} className={`${primaryButton} w-full`}>
              {busy ? c.savingChanges : c.saveChanges}
            </button>
            <FormFeedback
              tone={message === 'saved' ? 'success' : message === 'error' ? 'error' : undefined}
              message={statusText(message, lang)}
              reserveSpace
            />
          </form>
        </section>
      </div>
      <section aria-labelledby="profile-account-heading" className="site-card p-6">
        <h2 id="profile-account-heading" className="text-lg font-extrabold text-slate-900">
          {c.account}
        </h2>
        <button
          id="profile-delete"
          type="button"
          disabled={busy}
          className="mt-3 inline-flex min-h-[44px] items-center font-bold text-rose-700 hover:underline disabled:opacity-50"
          onClick={async () => {
            const confirmed = await confirm({
              title: c.deleteAccount,
              message: c.confirm,
              confirmLabel: c.deleteAccount,
              tone: 'danger',
            });
            if (confirmed) void deleteAccount();
          }}
        >
          {c.deleteAccount}
        </button>
        <FormFeedback
          tone={accountMessage === 'error' ? 'error' : accountMessage === 'saved' ? 'success' : undefined}
          message={statusText(accountMessage, lang)}
          className="mt-1"
          reserveSpace
        />
      </section>
      {confirmDialog}
    </div>
  );
}

export function ExamPreferencesPanel({
  profile,
  lang,
}: {
  profile: ProfileSettingsProfile;
  lang: Lang;
}) {
  const c = dashboardCopy[lang];
  const { busy, message, patchProfile } = useProfileSave();
  const categories = ['UR', 'OBC', 'EWS', 'SC', 'ST'] as const;
  const savedState = profile.state?.trim() ?? '';
  const legacyState = savedState && !isIndianState(savedState) ? savedState : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    await patchProfile({
      target_exam_slug: value('target_exam_slug') || null,
      category: value('category') || null,
      state: value('state') || null,
      part_d_choice: value('part_d_choice') || null,
    });
  }

  return (
    <section aria-labelledby="exam-preferences-heading" className="site-card p-6">
      <h2 id="exam-preferences-heading" className="text-lg font-extrabold text-slate-900">
        {c.examPreferences}
      </h2>
      <form className="mt-5 grid gap-5 text-sm font-bold sm:grid-cols-2" onSubmit={handleSubmit}>
        <label className="block">
          <span>{c.target_exam_slug}</span>
          <select
            id="pref-target-exam"
            className={field}
            name="target_exam_slug"
            defaultValue={profile.target_exam_slug ?? ''}
          >
            <option value="">—</option>
            {EXAM_HUBS.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span>{c.category}</span>
          <select id="pref-category" className={field} name="category" defaultValue={profile.category ?? ''}>
            <option value="">—</option>
            {categories.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span>{c.state}</span>
          <select
            id="pref-state"
            className={field}
            name="state"
            autoComplete="address-level1"
            defaultValue={savedState}
          >
            <option value="">—</option>
            {legacyState && <option value={legacyState}>{legacyState}</option>}
            {INDIAN_STATES.map((stateName) => (
              <option key={stateName} value={stateName}>
                {stateName}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span>{c.part_d_choice}</span>
          <select
            id="pref-part-d"
            className={field}
            name="part_d_choice"
            defaultValue={profile.part_d_choice ?? ''}
          >
            <option value="">—</option>
            <option value="hindi">{c.hindi}</option>
            <option value="english">{c.english}</option>
          </select>
        </label>
        <div className="space-y-2 sm:col-span-2">
          <button id="pref-save" disabled={busy} className={primaryButton}>
            {busy ? c.savingChanges : c.saveChanges}
          </button>
          <FormFeedback
            tone={message === 'saved' ? 'success' : message === 'error' ? 'error' : undefined}
            message={statusText(message, lang)}
            reserveSpace
          />
        </div>
      </form>
    </section>
  );
}

export function NotificationsPanel({ lang }: { lang: Lang }) {
  const c = dashboardCopy[lang];
  return (
    <section aria-labelledby="notifications-heading" className="site-card p-6">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-700">
          <BellOff className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 space-y-2">
          <h2 id="notifications-heading" className="text-lg font-extrabold text-slate-900">
            {c.notifications}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600">{c.notificationsEmpty}</p>
        </div>
      </div>
    </section>
  );
}

function subscribeAppearance(onChange: () => void) {
  window.addEventListener('omt:appearance', onChange);
  return () => window.removeEventListener('omt:appearance', onChange);
}

const appearanceOptions: {
  value: ThemePreference;
  icon: typeof Monitor;
  labelKey: 'themeSystem' | 'themeLight' | 'themeDark';
}[] = [
  { value: 'system', icon: Monitor, labelKey: 'themeSystem' },
  { value: 'light', icon: Sun, labelKey: 'themeLight' },
  { value: 'dark', icon: Moon, labelKey: 'themeDark' },
];

export function AppearancePanel({ lang, profileHref }: { lang: Lang; profileHref: string }) {
  const c = dashboardCopy[lang];
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const preference = useSyncExternalStore(
    subscribeAppearance,
    () => parseThemePreference(document.documentElement.dataset.preference),
    () => 'system',
  );
  const activeIndex = appearanceOptions.findIndex((option) => option.value === preference);
  const focusableIndex = activeIndex >= 0 ? activeIndex : 0;

  function handleOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = appearanceOptions.length;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % count;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    }
    if (nextIndex === null) return;
    const nextOption = appearanceOptions[nextIndex];
    if (!nextOption) return;
    event.preventDefault();
    setThemePreference(nextOption.value);
    optionRefs.current[nextIndex]?.focus();
  }

  return (
    <section aria-labelledby="appearance-heading" className="site-card p-6">
      <h2 id="appearance-heading" className="text-lg font-extrabold text-slate-900">
        {c.appearance}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{c.appearanceIntro}</p>
      <div role="radiogroup" aria-label={c.appearanceTheme} className="mt-5 grid gap-3 sm:grid-cols-3">
        {appearanceOptions.map((option, index) => {
          const active = option.value === preference;
          const Icon = option.icon;
          return (
            <button
              key={option.value}
              ref={(element) => {
                optionRefs.current[index] = element;
              }}
              id={`appearance-theme-${option.value}`}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={index === focusableIndex ? 0 : -1}
              onClick={() => setThemePreference(option.value)}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
              className={
                active
                  ? 'flex min-h-[44px] items-center gap-3 rounded-2xl border-2 border-blue-600 bg-blue-50 px-4 py-3 text-left text-sm font-bold text-blue-800'
                  : 'flex min-h-[44px] items-center gap-3 rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:border-blue-200 hover:bg-blue-50'
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden />
              {c[option.labelKey]}
            </button>
          );
        })}
      </div>
      <p className="mt-5 text-sm text-slate-600">
        {c.appearanceLanguageNote}{' '}
        <Link href={profileHref} className="font-bold text-blue-700 hover:underline">
          {c.profile}
        </Link>
      </p>
    </section>
  );
}
