export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export function parseThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function setThemePreference(preference: ThemePreference): void {
  window.dispatchEvent(new CustomEvent('omt:set-theme', { detail: preference }));
  try {
    localStorage.setItem('omt:theme', preference);
  } catch {
    // The selection still works for this document if storage is unavailable.
  }
}
