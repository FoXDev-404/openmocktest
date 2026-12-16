import { ROUTES } from '@/config/routes';
import { safeNext } from '@/lib/safe-next';

function within(target: string, base: string): boolean {
  const bare = base.replace(/\/$/, '');
  return target === bare || target.startsWith(base);
}

/** Where "Continue as a guest" may land: never a route middleware bounces back to /login/. */
export function guestHrefFor(next: unknown): string {
  const target = safeNext(next);
  if (within(target, ROUTES.login) || within(target, ROUTES.dashboard)) return ROUTES.home;
  return target;
}
