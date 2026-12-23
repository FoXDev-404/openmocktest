import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  INTERNAL_AUTH_HEADER,
  signInternalAuthHeader,
} from '@/lib/supabase/internal-auth-header';

const { getUser, headersMock, renderCacheState } = vi.hoisted(() => ({
  getUser: vi.fn(),
  headersMock: vi.fn<() => Promise<Headers>>(),
  renderCacheState: { store: null as Map<unknown, unknown> | null },
}));

vi.mock('server-only', () => ({}));
vi.mock('react', () => ({
  cache: <T extends (...args: never[]) => unknown>(fn: T): T => {
    return ((...args: Parameters<T>) => {
      if (!renderCacheState.store) return fn(...args);
      if (renderCacheState.store.has(fn)) {
        return renderCacheState.store.get(fn);
      }
      const value = fn(...args);
      renderCacheState.store.set(fn, value);
      return value;
    }) as T;
  },
}));
vi.mock('next/headers', () => ({
  headers: () => headersMock(),
}));
vi.mock('@/lib/supabase/server', () => ({
  serverClient: async () => ({ auth: { getUser } }),
}));

import { requireUser } from '@/server/auth';

const originalSecret = process.env.INTERNAL_AUTH_HEADER_SECRET;
const TEST_SECRET = 'unit-test-hmac-secret-for-auth-handoff';

beforeEach(() => {
  process.env.INTERNAL_AUTH_HEADER_SECRET = TEST_SECRET;
  renderCacheState.store = null;
  getUser.mockReset();
  headersMock.mockReset();
  headersMock.mockResolvedValue(new Headers());
});

afterEach(() => {
  renderCacheState.store = null;
  if (originalSecret === undefined) delete process.env.INTERNAL_AUTH_HEADER_SECRET;
  else process.env.INTERNAL_AUTH_HEADER_SECRET = originalSecret;
});

it('returns a private 401 JSON response when header is absent and session is missing', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: null });
  const result = await requireUser();
  if (result.ok) throw new Error('Expected a missing session to be rejected.');
  expect(result.response.status).toBe(401);
  expect(result.response.headers.get('cache-control')).toContain('no-store');
  expect(await result.response.json()).toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
  expect(getUser).toHaveBeenCalledTimes(1);
});

it('trusts a valid HMAC-signed middleware header without calling supabase.auth.getUser()', async () => {
  const signed = await signInternalAuthHeader({ id: 'user-1', email: 'student@example.com' });
  if (!signed) throw new Error('Expected signed header.');
  headersMock.mockResolvedValue(new Headers({ [INTERNAL_AUTH_HEADER]: signed }));

  const result = await requireUser();
  expect(result).toMatchObject({
    ok: true,
    user: { id: 'user-1', email: 'student@example.com' },
  });
  expect(getUser).not.toHaveBeenCalled();
});

it('rejects a tampered internal auth header and falls back to supabase.auth.getUser()', async () => {
  const signed = await signInternalAuthHeader({ id: 'user-1', email: 'student@example.com' });
  if (!signed) throw new Error('Expected signed header.');
  const [, sig] = signed.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({ id: 'admin-override', email: 'attacker@example.com', exp: Date.now() + 5_000 }),
  ).toString('base64url');
  headersMock.mockResolvedValue(
    new Headers({ [INTERNAL_AUTH_HEADER]: `${forgedPayload}.${sig}` }),
  );
  getUser.mockResolvedValue({ data: { user: null }, error: null });

  const result = await requireUser();
  if (result.ok) throw new Error('Expected tampered header with no session to be rejected.');
  expect(result.response.status).toBe(401);
  expect(getUser).toHaveBeenCalledTimes(1);
});

it('rejects an expired internal auth header and falls back to supabase.auth.getUser()', async () => {
  const expired = await signInternalAuthHeader(
    { id: 'user-1', email: 'student@example.com' },
    { now: Date.now() - 10_000, ttlMs: 5_000 },
  );
  if (!expired) throw new Error('Expected expired header.');
  headersMock.mockResolvedValue(new Headers({ [INTERNAL_AUTH_HEADER]: expired }));
  getUser.mockResolvedValue({
    data: { user: { id: 'user-fallback', email: 'fallback@example.com' } },
    error: null,
  });

  const result = await requireUser();
  expect(result).toMatchObject({
    ok: true,
    user: { id: 'user-fallback', email: 'fallback@example.com' },
  });
  expect(getUser).toHaveBeenCalledTimes(1);
});

it('falls back to supabase.auth.getUser() when headers() is unavailable outside a request scope', async () => {
  headersMock.mockRejectedValue(new Error('headers called outside request scope'));
  getUser.mockResolvedValue({
    data: { user: { id: 'user-direct', email: 'direct@example.com' } },
    error: null,
  });

  const result = await requireUser();
  expect(result).toMatchObject({
    ok: true,
    user: { id: 'user-direct', email: 'direct@example.com' },
  });
  expect(getUser).toHaveBeenCalledTimes(1);
});

it('deduplicates repeated requireUser() calls within a single React.cache() render', async () => {
  const signed = await signInternalAuthHeader({ id: 'user-cached', email: 'cached@example.com' });
  if (!signed) throw new Error('Expected signed header.');
  headersMock.mockResolvedValue(new Headers({ [INTERNAL_AUTH_HEADER]: signed }));

  renderCacheState.store = new Map();
  const [first, second, third] = await Promise.all([requireUser(), requireUser(), requireUser()]);

  expect(first).toMatchObject({ ok: true, user: { id: 'user-cached', email: 'cached@example.com' } });
  expect(second).toMatchObject({ ok: true, user: { id: 'user-cached', email: 'cached@example.com' } });
  expect(third).toMatchObject({ ok: true, user: { id: 'user-cached', email: 'cached@example.com' } });
  expect(headersMock).toHaveBeenCalledTimes(1);
  expect(getUser).not.toHaveBeenCalled();
});

it('uses live supabase.auth.getUser() when { live: true } is requested even if a signed header is present', async () => {
  const signed = await signInternalAuthHeader({ id: 'user-header', email: 'header@example.com' });
  if (!signed) throw new Error('Expected signed header.');
  headersMock.mockResolvedValue(new Headers({ [INTERNAL_AUTH_HEADER]: signed }));

  getUser.mockResolvedValueOnce({
    data: { user: { id: 'user-live', email: 'live@example.com' } },
    error: null,
  });
  const okResult = await requireUser({ live: true });
  expect(okResult).toMatchObject({
    ok: true,
    user: { id: 'user-live', email: 'live@example.com' },
  });
  expect(getUser).toHaveBeenCalledTimes(1);

  getUser.mockResolvedValueOnce({ data: { user: null }, error: new Error('Revoked') });
  const failResult = await requireUser({ live: true });
  if (failResult.ok) throw new Error('Expected revoked live session to be rejected.');
  expect(failResult.response.status).toBe(401);
});
