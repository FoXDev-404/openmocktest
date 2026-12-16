import { ROUTES } from '@/config/routes';
import { withinPath } from '@/lib/next-path';
import { safeNext } from '@/lib/safe-next';

export type SessionLookup = () => Promise<{ user: unknown | null }>;

/** Destination for an already-signed-in visitor, or null to show the sign-in form.
 *  No `next` means the visitor came from a plain "Sign In" button, so the dashboard
 *  is the useful answer; an explicit `/` is still honoured. */
export async function signedInRedirectTarget(
  next: unknown,
  lookup: SessionLookup,
): Promise<string | null> {
  let user: unknown | null = null;
  try {
    ({ user } = await lookup());
  } catch {
    return null;
  }
  if (!user) return null;
  const requested = typeof next === 'string' && next.length > 0 ? safeNext(next) : ROUTES.dashboard;
  return withinPath(requested, ROUTES.login) ? ROUTES.home : requested;
}
