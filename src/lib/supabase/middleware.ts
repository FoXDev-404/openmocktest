import { createServerClient, type SetAllCookies } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { ROUTES } from '@/config/routes';
import { publicAuthConfig } from './config';
import { getVerifiedClaimsUser } from './jwks';

export async function updateSession(request: NextRequest) {
  const { url, key } = publicAuthConfig();
  const changes: Parameters<SetAllCookies>[0] = [];
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, cacheHeaders) {
        for (const cookie of cookies) {
          request.cookies.set(cookie.name, cookie.value);
          changes.push(cookie);
        }
        for (const [name, value] of Object.entries(cacheHeaders)) headers.set(name, value);
      },
    },
  });

  const user = await getVerifiedClaimsUser(supabase, { url, key });
  const { pathname, search } = request.nextUrl;
  const protectedPage = [ROUTES.dashboard, ROUTES.admin].some(
    path => pathname === path.slice(0, -1) || pathname.startsWith(path),
  );
  let response: NextResponse;
  if (protectedPage && !user) {
    const login = new URL(ROUTES.login, request.url);
    login.searchParams.set('next', pathname + search);
    response = NextResponse.redirect(login);
  } else {
    response = NextResponse.next({ request: { headers: request.headers } });
  }
  for (const { name, value, options } of changes) response.cookies.set(name, value, options);
  for (const [name, value] of headers) response.headers.set(name, value);
  return response;
}
