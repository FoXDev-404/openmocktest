import { ROUTES } from '@/config/routes';
import { withinPath } from '@/lib/next-path';
import { safeNext } from '@/lib/safe-next';

/** Where "Continue as a guest" may land: never a route middleware bounces back to /login/. */
export function guestHrefFor(next: unknown): string {
  const target = safeNext(next);
  if (withinPath(target, ROUTES.login) || withinPath(target, ROUTES.dashboard)) return ROUTES.home;
  return target;
}
