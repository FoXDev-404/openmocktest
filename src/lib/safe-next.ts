import { ROUTES } from '@/config/routes';

/** Return a path that stays local both before and after URL normalization. */
export function safeNext(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return ROUTES.home;
  if (value.includes('\\') || Array.from(value).some((c) => c.charCodeAt(0) < 32)) return ROUTES.home;

  const base = 'https://local.invalid';
  const url = new URL(value, base);
  if (url.origin !== base || url.pathname.startsWith('//') || /%2f|%5c/i.test(url.pathname)) return ROUTES.home;
  return url.pathname + url.search + url.hash;
}
