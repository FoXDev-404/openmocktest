import { beforeEach, expect, it, vi } from 'vitest';
import { resetJwksCache } from '@/lib/supabase/jwks';
import { requireUser } from '@/server/auth';

const { getClaims, getUser } = vi.hoisted(() => ({
  getClaims: vi.fn(),
  getUser: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  serverClient: async () => ({ auth: { getClaims, getUser } }),
}));

beforeEach(() => {
  getClaims.mockReset();
  getUser.mockReset();
  resetJwksCache();
});

it('returns a private 401 JSON response when the session is missing', async () => {
  getClaims.mockResolvedValue({ data: null, error: null });
  const result = await requireUser();
  if (result.ok) throw new Error('Expected a missing session to be rejected.');
  expect(result.response.status).toBe(401);
  expect(result.response.headers.get('cache-control')).toContain('no-store');
  expect(await result.response.json()).toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
  expect(getUser).not.toHaveBeenCalled();
});

it('returns a private 401 JSON response when JWT verification fails', async () => {
  getClaims.mockResolvedValue({ data: null, error: new Error('Invalid JWT signature') });
  const result = await requireUser();
  if (result.ok) throw new Error('Expected an invalid JWT to be rejected.');
  expect(result.response.status).toBe(401);
  expect(result.response.headers.get('cache-control')).toContain('no-store');
  expect(await result.response.json()).toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
  expect(getUser).not.toHaveBeenCalled();
});

it('returns the verified user mapped from claims without calling getUser()', async () => {
  getClaims.mockResolvedValue({
    data: { claims: { sub: 'user-1', email: 'student@example.com' } },
    error: null,
  });
  const result = await requireUser();
  expect(result).toMatchObject({
    ok: true,
    user: { id: 'user-1', email: 'student@example.com' },
  });
  expect(getClaims).toHaveBeenCalledTimes(1);
  expect(getUser).not.toHaveBeenCalled();
});

it('uses live supabase.auth.getUser() when { live: true } is requested', async () => {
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
  expect(getClaims).not.toHaveBeenCalled();

  getUser.mockResolvedValueOnce({ data: { user: null }, error: new Error('Revoked') });
  const failResult = await requireUser({ live: true });
  if (failResult.ok) throw new Error('Expected revoked live session to be rejected.');
  expect(failResult.response.status).toBe(401);
});
