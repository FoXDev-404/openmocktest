import { beforeEach, expect, it, vi } from 'vitest';
import { requireUser } from '@/server/auth';

const getUser = vi.hoisted(() => vi.fn());
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({ serverClient: async () => ({ auth: { getUser } }) }));
beforeEach(() => getUser.mockReset());

it('returns a private 401 JSON response when the session is missing', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: null });
  const result = await requireUser();
  if (result.ok) throw new Error('Expected a missing session to be rejected.');
  expect(result.response.status).toBe(401);
  expect(result.response.headers.get('cache-control')).toContain('no-store');
  expect(await result.response.json()).toMatchObject({ ok: false, error: { code: 'UNAUTHORIZED' } });
});

it('returns the verified user to the handler', async () => {
  const user = { id: 'user-1' };
  getUser.mockResolvedValue({ data: { user }, error: null });
  const result = await requireUser();
  expect(result).toMatchObject({ ok: true, user });
});
