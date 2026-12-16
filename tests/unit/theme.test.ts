import { describe, expect, it } from 'vitest';
import { THEME_PREFERENCES, parseThemePreference } from '@/lib/theme';

describe('theme preference helpers', () => {
  it('lists the supported preferences in display order', () => {
    expect(THEME_PREFERENCES).toEqual(['system', 'light', 'dark']);
  });

  it('parses valid values and falls back to system', () => {
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('bogus')).toBe('system');
    expect(parseThemePreference('DARK')).toBe('system');
    expect(parseThemePreference('')).toBe('system');
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference(undefined)).toBe('system');
    expect(parseThemePreference(42)).toBe('system');
  });
});
