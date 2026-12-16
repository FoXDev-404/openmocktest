import { describe, expect, it } from 'vitest';
import { ROUTES } from '@/config/routes';
import {
  PROFILE_TABS,
  formatMemberSince,
  profileInitial,
  profileTabHref,
  resolveProfileTab,
} from '@/lib/profile';

describe('resolveProfileTab', () => {
  it('accepts valid tabs, arrays and falls back to the supplied default', () => {
    expect(PROFILE_TABS).toEqual(['profile', 'exam-preferences', 'notifications', 'appearance']);
    expect(resolveProfileTab(undefined)).toBe('profile');
    expect(resolveProfileTab(null, 'exam-preferences')).toBe('exam-preferences');
    expect(resolveProfileTab('', 'exam-preferences')).toBe('exam-preferences');
    expect(resolveProfileTab('bogus')).toBe('profile');
    expect(resolveProfileTab('appearance')).toBe('appearance');
    expect(resolveProfileTab(['exam-preferences', 'profile'])).toBe('exam-preferences');
    expect(resolveProfileTab(['bogus'], 'notifications')).toBe('notifications');
  });
});

describe('profileTabHref', () => {
  it('builds tab links relative to the base route and default tab', () => {
    expect(ROUTES.dashboardProfile).toBe('/dashboard/profile/');
    expect(profileTabHref('profile')).toBe('/dashboard/profile/');
    expect(profileTabHref('exam-preferences')).toBe('/dashboard/profile/?tab=exam-preferences');
    expect(profileTabHref('notifications')).toBe('/dashboard/profile/?tab=notifications');
    expect(profileTabHref('appearance')).toBe('/dashboard/profile/?tab=appearance');
    expect(profileTabHref('appearance', ROUTES.settings, 'exam-preferences')).toBe(
      '/dashboard/settings/?tab=appearance',
    );
    expect(profileTabHref('exam-preferences', ROUTES.settings, 'exam-preferences')).toBe(
      ROUTES.settings,
    );
    expect(profileTabHref('profile', ROUTES.settings, 'exam-preferences')).toBe(
      '/dashboard/settings/?tab=profile',
    );
  });
});

describe('formatMemberSince', () => {
  it('formats the join date in IST in English and Hindi', () => {
    expect(formatMemberSince('2023-11-16T10:00:00Z', 'en')).toBe('16 Nov 2023');
    expect(formatMemberSince('2023-11-16T10:00:00Z', 'hi')).toBe('16 नव॰ 2023');
  });

  it('rolls the date over at IST midnight', () => {
    expect(formatMemberSince('2023-11-16T20:00:00Z', 'en')).toBe('17 Nov 2023');
    expect(formatMemberSince('2023-11-16T20:00:00Z', 'hi')).toBe('17 नव॰ 2023');
  });

  it('returns a dash for invalid dates', () => {
    expect(formatMemberSince('not-a-date', 'en')).toBe('—');
    expect(formatMemberSince('', 'hi')).toBe('—');
  });
});

describe('profileInitial', () => {
  it('uses the first letter of the display name', () => {
    expect(profileInitial('Rajpal Kumar')).toBe('R');
    expect(profileInitial('  ravi   sharma')).toBe('R');
    expect(profileInitial('123 abc')).toBe('1');
  });

  it('falls back to the email when the name is empty', () => {
    expect(profileInitial('', 'student@example.test')).toBe('S');
    expect(profileInitial('   ', '  omprakash@example.test')).toBe('O');
    expect(profileInitial(null, 'zoya@example.test')).toBe('Z');
  });

  it('handles Devanagari names and empty inputs', () => {
    expect(profileInitial('आर्यन सिंह')).toBe('आ');
    expect(profileInitial(null, null)).toBe('U');
    expect(profileInitial('', '   ')).toBe('U');
    expect(profileInitial(undefined, undefined)).toBe('U');
  });
});
