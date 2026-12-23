import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  INTERNAL_AUTH_HEADER,
  verifyInternalAuthHeader,
  type VerifiedUser,
} from '@/lib/supabase/internal-auth-header';
import { serverClient } from '@/lib/supabase/server';

export type { VerifiedUser };

export type RequireUserOptions = {
  /** Force a live Supabase Auth getUser() network check for high-sensitivity mutations. */
  live?: boolean;
};

function unauthorizedResponse() {
  return NextResponse.json({
    ok: false, error: { code: 'UNAUTHORIZED', message: 'Sign in to access this resource.' },
  }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
}

async function readVerifiedHeaderUser(): Promise<VerifiedUser | null> {
  let headerStore: Headers;
  try {
    headerStore = await headers();
  } catch {
    return null;
  }
  return verifyInternalAuthHeader(headerStore.get(INTERNAL_AUTH_HEADER));
}

const getCachedSession = cache(async () => {
  const headerUser = await readVerifiedHeaderUser();
  const supabase = await serverClient();
  if (headerUser) {
    return { supabase, user: headerUser };
  }
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { supabase, user: null };
  }
  const verified: VerifiedUser = { id: user.id, email: user.email };
  return { supabase, user: verified };
});

/**
 * Resolves the verified user for the current request, trusting a valid middleware-signed
 * HMAC header before falling back to supabase.auth.getUser(). Deduplicated per render
 * via React.cache().
 */
export const getVerifiedRequestUser = cache(async (): Promise<VerifiedUser | null> => {
  const headerUser = await readVerifiedHeaderUser();
  if (headerUser) {
    return headerUser;
  }
  const { user } = await getCachedSession();
  return user;
});

export async function requireUser(options?: RequireUserOptions) {
  if (options?.live) {
    const supabase = await serverClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return { ok: false, response: unauthorizedResponse() } as const;
    }
    const verified: VerifiedUser = { id: user.id, email: user.email };
    return { ok: true, user: verified, supabase } as const;
  }

  const { supabase, user } = await getCachedSession();
  if (!user) {
    return { ok: false, response: unauthorizedResponse() } as const;
  }
  return { ok: true, user, supabase } as const;
}
