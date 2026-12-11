import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { ROUTES } from '@/config/routes';
import { safeNext } from '@/lib/safe-next';
import { serverClient } from '@/lib/supabase/server';

const codeSchema = z.string().min(1).max(2048);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get('next'));
  const code = codeSchema.safeParse(params.get('code'));
  const destination = new URL(ROUTES.login, request.url);
  destination.searchParams.set('next', next);
  destination.searchParams.set('error', 'oauth');
  if (code.success && !params.has('error')) {
    const supabase = await serverClient();
    const flowId = params.get('sb_flow_id');
    const { error } = await supabase.auth.exchangeCodeForSession(code.data, flowId ? { flowId } : undefined);
    if (!error) return privateRedirect(new URL(next, request.url));
  }
  return privateRedirect(destination);
}

function privateRedirect(url: URL) {
  return NextResponse.redirect(url, { headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } });
}
