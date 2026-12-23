import 'server-only';
import { cache } from 'react';
import { NextResponse } from 'next/server';
import { getVerifiedClaimsUser, type VerifiedUser } from '@/lib/supabase/jwks';
import { serverClient } from '@/lib/supabase/server';

export type RequireUserOptions = {
  /** Force a live Supabase Auth getUser() network check for high-sensitivity mutations. */
  live?: boolean;
};

function unauthorizedResponse() {
  return NextResponse.json({
    ok: false, error: { code: 'UNAUTHORIZED', message: 'Sign in to access this resource.' },
  }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
}

const getCachedClaimsSession = cache(async () => {
  const supabase = await serverClient();
  const user = await getVerifiedClaimsUser(supabase);
  return { supabase, user };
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

  const { supabase, user } = await getCachedClaimsSession();
  if (!user) {
    return { ok: false, response: unauthorizedResponse() } as const;
  }
  return { ok: true, user, supabase } as const;
}
