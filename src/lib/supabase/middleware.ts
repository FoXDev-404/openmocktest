import { createServerClient, type SetAllCookies } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { ROUTES } from '@/config/routes';
import { publicAuthConfig } from './config';
import { INTERNAL_AUTH_HEADER, signInternalAuthHeader } from './internal-auth-header';

export async function updateSession(request: NextRequest) {
  const { url, key } = publicAuthConfig();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(INTERNAL_AUTH_HEADER);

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

  const { data: { user }, error } = await supabase.auth.getUser();
  const verifiedUser = !error && user ? { id: user.id, email: user.email } : null;
  const { pathname, search } = request.nextUrl;
  const protectedPage = [ROUTES.dashboard, ROUTES.admin].some(
    path => pathname === path.slice(0, -1) || pathname.startsWith(path),
  );
  let response: NextResponse;
  if (protectedPage && !verifiedUser) {
    const login = new URL(ROUTES.login, request.url);
    login.searchParams.set('next', pathname + search);
    response = NextResponse.redirect(login);
  } else {
    if (verifiedUser) {
      const signed = await signInternalAuthHeader(verifiedUser);
      if (signed) {
        requestHeaders.set(INTERNAL_AUTH_HEADER, signed);
      }
    }
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }
  for (const { name, value, options } of changes) response.cookies.set(name, value, options);
  for (const [name, value] of headers) response.headers.set(name, value);
  return response;
}
