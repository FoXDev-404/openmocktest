import { ROUTES } from '@/config/routes';
import type { Lang } from '@/types/domain';

export const PROFILE_TABS = ['profile', 'exam-preferences', 'notifications', 'appearance'] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

export type ProfileSettingsProfile = {
  display_name: string | null;
  state: string | null;
  category: 'UR' | 'OBC' | 'EWS' | 'SC' | 'ST' | null;
  target_exam_slug: string | null;
  preferred_lang: Lang;
  part_d_choice: 'hindi' | 'english' | null;
  created_at: string;
  role: 'user' | 'admin';
};

export function resolveProfileTab(
  value: string | string[] | undefined | null,
  fallback: ProfileTab = 'profile',
): ProfileTab {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (candidate && (PROFILE_TABS as readonly string[]).includes(candidate)) {
    return candidate as ProfileTab;
  }
  return fallback;
}

export function profileTabHref(
  tab: ProfileTab,
  base: string = ROUTES.dashboardProfile,
  defaultTab: ProfileTab = 'profile',
): string {
  return tab === defaultTab ? base : `${base}?tab=${tab}`;
}

export function formatMemberSince(iso: string, lang: Lang): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function profileInitial(
  displayName: string | null | undefined,
  email?: string | null,
): string {
  const source = displayName?.trim() || email?.trim() || '';
  for (const char of source) {
    if (/[\p{L}\p{N}]/u.test(char)) return char.toLocaleUpperCase();
  }
  return 'U';
}
