'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { parseThemePreference, setThemePreference } from '@/lib/theme';

function subscribe(onChange: () => void) {
  window.addEventListener('omt:appearance', onChange);
  return () => window.removeEventListener('omt:appearance', onChange);
}

export function ThemeSwitch() {
  const preference = useSyncExternalStore(
    subscribe,
    () => parseThemePreference(document.documentElement.dataset.preference),
    () => 'system',
  );
  const Icon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;
  return (
    <label className="theme-switch site-header-icon-btn" title="Theme / थीम">
      <Icon size={18} aria-hidden="true" />
      <select
        id="theme-switch"
        aria-label="Theme / थीम"
        value={preference}
        onChange={event => setThemePreference(parseThemePreference(event.currentTarget.value))}
      >
        <option value="system">System / डिवाइस</option>
        <option value="light">Light / हल्का</option>
        <option value="dark">Dark / गहरा</option>
      </select>
    </label>
  );
}
