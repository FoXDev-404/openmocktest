import { ROUTES } from '@/config/routes';
import { withinPath } from '@/lib/next-path';
import { safeNext } from '@/lib/safe-next';

export type SessionLookup = () => Promise<{ user: unknown | null }>;

/** Destination for an already-signed-in visitor, or null to show the sign-in form. */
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
  const target = safeNext(next);
  return withinPath(target, ROUTES.login) ? ROUTES.home : target;
}
