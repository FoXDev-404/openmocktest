import { createServerClient } from '@supabase/ssr';
import type { JWK } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getCachedJwks,
  getVerifiedClaimsUser,
  JWKS_TTL_MS,
  resetJwksCache,
} from '@/lib/supabase/jwks';
import { updateSession } from '@/lib/supabase/middleware';

const SUPABASE_URL = 'https://localtest.supabase.co';
const SUPABASE_KEY = 'anon-test-key';
const STORAGE_KEY = 'sb-localtest-auth-token';
const KID = 'es256-test-kid-1';

function toBase64Url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  return Buffer.from(bytes).toString('base64url');
}

async function generateEs256KeyPair() {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const publicJwk = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JWK;
  publicJwk.kid = KID;
  publicJwk.alg = 'ES256';
  publicJwk.use = 'sig';
  publicJwk.key_ops = ['verify'];
  return { privateKey: pair.privateKey, publicJwk };
}

async function signEs256Jwt(
  privateKey: CryptoKey,
  claims: Record<string, unknown>,
  kid = KID,
): Promise<string> {
  const header = toBase64Url(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid }));
  const payload = toBase64Url(JSON.stringify(claims));
  const data = new TextEncoder().encode(`${header}.${payload}`);
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, data),
  );
  return `${header}.${payload}.${toBase64Url(signature)}`;
}

function makeSessionCookieValue(accessToken: string, refreshToken: string, expiresAt: number): string {
  const session = {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: { id: 'user-es256', email: 'student@openmocktest.com' },
  };
  return `base64-${toBase64Url(JSON.stringify(session))}`;
}

function parseUrl(input: string | URL | Request): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

describe('JWKS cache helper', () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = SUPABASE_KEY;
    resetJwksCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it('caches JWKS across calls within TTL, deduplicates concurrent fetches, and refreshes after TTL', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ keys: [{ kty: 'EC', kid: KID, key_ops: ['verify'] }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const [first, second] = await Promise.all([getCachedJwks(), getCachedJwks()]);
    expect(first?.keys).toHaveLength(1);
    expect(second?.keys).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`, {
      headers: { apikey: SUPABASE_KEY },
    });

    await getCachedJwks();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(JWKS_TTL_MS + 1);
    await getCachedJwks();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not cache failed JWKS responses and retries on the next call', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ keys: [{ kty: 'EC', kid: KID, key_ops: ['verify'] }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );

    expect(await getCachedJwks()).toBeUndefined();
    const recovered = await getCachedJwks();
    expect(recovered?.keys).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('Local ES256 session verification with Web Crypto and cached JWKS', () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = SUPABASE_KEY;
    resetJwksCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it('verifies a valid ES256 session locally in middleware and downstream with 0 Supabase Auth calls once JWKS is cached', async () => {
    const { privateKey, publicJwk } = await generateEs256KeyPair();
    const nowSec = Math.floor(Date.now() / 1000);
    const expSec = nowSec + 3600;
    const accessToken = await signEs256Jwt(privateKey, {
      sub: 'user-es256',
      email: 'student@openmocktest.com',
      role: 'authenticated',
      aud: 'authenticated',
      iss: `${SUPABASE_URL}/auth/v1`,
      iat: nowSec,
      exp: expSec,
      aal: 'aal1',
      session_id: 'session-1',
    });

    const requestedUrls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      requestedUrls.push(url);
      if (url.endsWith('/auth/v1/.well-known/jwks.json')) {
        return new Response(JSON.stringify({ keys: [publicJwk] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      throw new Error(`Unexpected external Auth call: ${url}`);
    });

    // Warm the JWKS cache once
    await getCachedJwks();
    expect(requestedUrls).toEqual([`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`]);
    requestedUrls.length = 0;

    const cookieValue = makeSessionCookieValue(accessToken, 'refresh-token-1', expSec);
    const request = new NextRequest('https://openmocktest.com/dashboard/', {
      headers: { cookie: `${STORAGE_KEY}=${cookieValue}` },
    });

    const middlewareResponse = await updateSession(request);
    expect(middlewareResponse.status).toBe(200);
    expect(middlewareResponse.headers.get('x-middleware-next')).toBe('1');
    expect(middlewareResponse.headers.get('cache-control')).toBe('private, no-store');

    // Downstream server client verification (same behavior as requireUser)
    const downstreamClient = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
      cookies: {
        getAll: () => [{ name: STORAGE_KEY, value: cookieValue }],
        setAll: () => {},
      },
    });
    const getUserSpy = vi.spyOn(downstreamClient.auth, 'getUser');
    const verified = await getVerifiedClaimsUser(downstreamClient);

    expect(verified).toEqual({ id: 'user-es256', email: 'student@openmocktest.com' });
    expect(getUserSpy).not.toHaveBeenCalled();
    expect(requestedUrls).toEqual([]);
  });

  it('rejects a tampered ES256 JWT with 307 redirect in middleware and null downstream', async () => {
    const { privateKey, publicJwk } = await generateEs256KeyPair();
    const nowSec = Math.floor(Date.now() / 1000);
    const expSec = nowSec + 3600;
    const validJwt = await signEs256Jwt(privateKey, {
      sub: 'user-es256',
      email: 'student@openmocktest.com',
      role: 'authenticated',
      aud: 'authenticated',
      iss: `${SUPABASE_URL}/auth/v1`,
      iat: nowSec,
      exp: expSec,
      aal: 'aal1',
      session_id: 'session-1',
    });
    const [h, , s] = validJwt.split('.');
    const tamperedPayload = toBase64Url(
      JSON.stringify({
        sub: 'attacker-admin',
        email: 'attacker@evil.example',
        role: 'authenticated',
        aud: 'authenticated',
        iss: `${SUPABASE_URL}/auth/v1`,
        iat: nowSec,
        exp: expSec,
        aal: 'aal1',
        session_id: 'session-1',
      }),
    );
    const tamperedJwt = `${h}.${tamperedPayload}.${s}`;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.endsWith('/auth/v1/.well-known/jwks.json')) {
        return new Response(JSON.stringify({ keys: [publicJwk] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      throw new Error(`Unexpected external Auth call: ${url}`);
    });

    const cookieValue = makeSessionCookieValue(tamperedJwt, 'refresh-token-1', expSec);
    const request = new NextRequest('https://openmocktest.com/dashboard/', {
      headers: { cookie: `${STORAGE_KEY}=${cookieValue}` },
    });

    const response = await updateSession(request);
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://openmocktest.com/login/?next=%2Fdashboard%2F',
    );

    const downstreamClient = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
      cookies: {
        getAll: () => [{ name: STORAGE_KEY, value: cookieValue }],
        setAll: () => {},
      },
    });
    expect(await getVerifiedClaimsUser(downstreamClient)).toBeNull();
  });

  it('refreshes an expired access token in middleware and verifies the refreshed token locally downstream with 0 extra calls', async () => {
    const { privateKey, publicJwk } = await generateEs256KeyPair();
    const nowSec = Math.floor(Date.now() / 1000);
    const expiredSec = nowSec - 60;
    const freshExpSec = nowSec + 3600;

    const expiredToken = await signEs256Jwt(privateKey, {
      sub: 'user-es256',
      email: 'student@openmocktest.com',
      role: 'authenticated',
      aud: 'authenticated',
      iss: `${SUPABASE_URL}/auth/v1`,
      iat: nowSec - 3660,
      exp: expiredSec,
      aal: 'aal1',
      session_id: 'session-1',
    });
    const refreshedToken = await signEs256Jwt(privateKey, {
      sub: 'user-es256',
      email: 'student@openmocktest.com',
      role: 'authenticated',
      aud: 'authenticated',
      iss: `${SUPABASE_URL}/auth/v1`,
      iat: nowSec,
      exp: freshExpSec,
      aal: 'aal1',
      session_id: 'session-1',
    });

    const authCalls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.endsWith('/auth/v1/.well-known/jwks.json')) {
        return new Response(JSON.stringify({ keys: [publicJwk] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      authCalls.push(url);
      if (url.includes('/auth/v1/token?grant_type=refresh_token')) {
        return new Response(
          JSON.stringify({
            access_token: refreshedToken,
            refresh_token: 'refresh-token-2',
            token_type: 'bearer',
            expires_in: 3600,
            expires_at: freshExpSec,
            user: { id: 'user-es256', email: 'student@openmocktest.com' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected external Auth call: ${url}`);
    });

    await getCachedJwks();
    const expiredCookie = makeSessionCookieValue(expiredToken, 'refresh-token-1', expiredSec);
    const request = new NextRequest('https://openmocktest.com/dashboard/', {
      headers: { cookie: `${STORAGE_KEY}=${expiredCookie}` },
    });

    const response = await updateSession(request);
    expect(response.status).toBe(200);
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(authCalls).toHaveLength(1);
    expect(authCalls[0]).toContain('/auth/v1/token?grant_type=refresh_token');

    // Collect refreshed cookies written by middleware and pass them to the downstream handler
    const refreshedCookies = response.cookies.getAll().map(c => ({ name: c.name, value: c.value }));
    expect(refreshedCookies.length).toBeGreaterThan(0);

    const downstreamClient = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
      cookies: {
        getAll: () => refreshedCookies,
        setAll: () => {},
      },
    });
    const verified = await getVerifiedClaimsUser(downstreamClient);
    expect(verified).toEqual({ id: 'user-es256', email: 'student@openmocktest.com' });
    // Still only the 1 refresh call from middleware — 0 downstream Auth calls
    expect(authCalls).toHaveLength(1);
  });
});
