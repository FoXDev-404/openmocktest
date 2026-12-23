import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { exchangeCodeForSessionMock, getClaimsMock, getUserMock, createServerClientMock } = vi.hoisted(() => ({
  exchangeCodeForSessionMock: vi.fn(),
  getClaimsMock: vi.fn(),
  getUserMock: vi.fn(),
  createServerClientMock: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  serverClient: async () => ({
    auth: { exchangeCodeForSession: exchangeCodeForSessionMock },
  }),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: createServerClientMock,
}));

import { GET as authCallbackGet } from '@/app/auth/callback/route';
import { resetJwksCache } from '@/lib/supabase/jwks';
import { updateSession } from '@/lib/supabase/middleware';

describe('GET /auth/callback', () => {
  beforeEach(() => {
    exchangeCodeForSessionMock.mockReset();
  });

  it('exchanges PKCE code with optional sb_flow_id and redirects to safe next', async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null });

    const request = new NextRequest(
      'https://openmocktest.com/auth/callback/?code=abc-123&sb_flow_id=flow-9&next=%2Fdashboard%2Fweak-chapters%2F%3Ftab%3D1',
    );
    const response = await authCallbackGet(request);

    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith('abc-123', { flowId: 'flow-9' });
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://openmocktest.com/dashboard/weak-chapters/?tab=1',
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
  });

  it('rejects open-redirect next targets on both success and failure', async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null });

    const okRes = await authCallbackGet(
      new NextRequest('https://openmocktest.com/auth/callback/?code=abc&next=https://evil.example/'),
    );
    expect(okRes.headers.get('location')).toBe('https://openmocktest.com/');

    const errRes = await authCallbackGet(
      new NextRequest('https://openmocktest.com/auth/callback/?error=access_denied&next=//evil.example/'),
    );
    expect(errRes.headers.get('location')).toBe('https://openmocktest.com/login/?next=%2F&error=oauth');
  });

  it('redirects back to /login/?error=oauth when code exchange fails or code is missing', async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: new Error('bad code') });

    const failedExchange = await authCallbackGet(
      new NextRequest('https://openmocktest.com/auth/callback/?code=bad&next=%2Fdashboard%2F'),
    );
    expect(failedExchange.status).toBe(307);
    expect(failedExchange.headers.get('location')).toBe(
      'https://openmocktest.com/login/?next=%2Fdashboard%2F&error=oauth',
    );

    exchangeCodeForSessionMock.mockReset();
    const missingCode = await authCallbackGet(
      new NextRequest('https://openmocktest.com/auth/callback/?next=%2Fdashboard%2F'),
    );
    expect(exchangeCodeForSessionMock).not.toHaveBeenCalled();
    expect(missingCode.headers.get('location')).toBe(
      'https://openmocktest.com/login/?next=%2Fdashboard%2F&error=oauth',
    );
  });
});

describe('updateSession middleware helper', () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const cachedJwks = { keys: [{ kty: 'EC', kid: 'kid-1', key_ops: ['verify'] }] };

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    resetJwksCache();
    getClaimsMock.mockReset();
    getUserMock.mockReset();
    createServerClientMock.mockReset();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(cachedJwks), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    createServerClientMock.mockImplementation((_url, _key, options) => {
      options.cookies.setAll([{ name: 'sb-refreshed', value: 'token', options: { path: '/' } }], {
        'X-Supabase-Test': '1',
      });
      return { auth: { getClaims: getClaimsMock, getUser: getUserMock } };
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it('redirects unauthenticated /dashboard/* requests to /login/?next=... with private no-store', async () => {
    getClaimsMock.mockResolvedValue({ data: null, error: null });

    const response = await updateSession(
      new NextRequest('https://openmocktest.com/dashboard/settings/?tab=profile'),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://openmocktest.com/login/?next=%2Fdashboard%2Fsettings%2F%3Ftab%3Dprofile',
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.cookies.get('sb-refreshed')?.value).toBe('token');
    expect(getClaimsMock).toHaveBeenCalledWith(undefined, { jwks: cachedJwks });
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it('allows authenticated /dashboard/* requests and forwards refreshed cookies', async () => {
    getClaimsMock.mockResolvedValue({
      data: { claims: { sub: 'user-1', email: 'student@example.com' } },
      error: null,
    });

    const response = await updateSession(
      new NextRequest('https://openmocktest.com/dashboard/'),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.cookies.get('sb-refreshed')?.value).toBe('token');
    expect(getClaimsMock).toHaveBeenCalledWith(undefined, { jwks: cachedJwks });
    expect(getUserMock).not.toHaveBeenCalled();
  });
});
