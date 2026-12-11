import 'server-only';
import { NextResponse } from 'next/server';
import { serverClient } from '@/lib/supabase/server';

export async function requireUser() {
  const supabase = await serverClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { ok: false, response: NextResponse.json({
      ok: false, error: { code: 'UNAUTHORIZED', message: 'Sign in to access this resource.' },
    }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } }) } as const;
  }
  return { ok: true, user, supabase } as const;
}
