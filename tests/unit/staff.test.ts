import { describe, expect, it, vi } from 'vitest';
import { changeSchema, teamRoles } from '@/lib/staff';

vi.mock('server-only', () => ({}));
const session = vi.hoisted(() => vi.fn());
vi.mock('@/server/auth', () => ({ requireUser: session }));
vi.mock('@/server/staff', () => ({ changeStaff: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { changeStaff } from '@/server/staff';
import { updateTeam } from '@/app/admin/actions';

const id = '10000000-0000-4000-8000-000000000012';

describe('staff access', () => {
  it.each(teamRoles)('accepts %s and explicit revocation', role => {
    expect(changeSchema.safeParse({ mode: 'add', email: 'member@example.test', role }).success).toBe(true);
    expect(changeSchema.safeParse({ mode: 'edit', id, previous: role, role: null }).success).toBe(true);
  });

  it('rejects assigning, modifying or removing the owner and forged actor IDs', () => {
    const edit = { mode: 'edit', id, previous: 'admin', role: 'reviewer' };
    for (const input of [
      { ...edit, previous: 'super_admin', role: null },
      { ...edit, role: 'super_admin' },
      { ...edit, actorId: id },
      { mode: 'add', role: 'super_admin', email: 'owner@example.test' },
    ]) expect(changeSchema.safeParse(input).success).toBe(false);
  });

  it('blocks signed-out action requests before database access', async () => {
    session.mockResolvedValueOnce({ ok: false });
    await expect(updateTeam({ mode: 'add', role: 'admin', email: 'member@example.test' })).resolves.toBe('forbidden');
    expect(changeStaff).not.toHaveBeenCalled();
  });

  it('takes the actor only from the verified session', async () => {
    session.mockResolvedValueOnce({ ok: true, user: { id } });
    vi.mocked(changeStaff).mockResolvedValueOnce('forbidden');
    const input = { mode: 'add', role: 'admin', email: 'member@example.test' };
    expect(await updateTeam(input)).toBe('forbidden');
    expect(changeStaff).toHaveBeenCalledWith(id, input);
  });
});
