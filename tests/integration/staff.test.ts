import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb, type DbClient } from '@/db/client';
import { staffActivity, staffMembers } from '@/db/schema';
import { teamRoles } from '@/lib/staff';
import { changeStaff, loadStaffPage } from '@/server/staff';
import { ensureAttemptSchema } from '../support/attempt-schema';

vi.mock('server-only', () => ({}));
let connection: DbClient;
vi.mock('@/server/http', () => ({
  withDb: <T>(fn: (db: DbClient) => Promise<T>) => fn(connection),
}));

const url = process.env.TEST_DATABASE_URL;
it.skipIf(!url)('restricts team management to verified owners and audits successful changes once', async () => {
  if (!url) throw new Error('Missing test DB');
  const db = createDb(url);
  const rollback = new Error('rollback staff test');
  try {
    await ensureAttemptSchema(db);
    await expect(db.transaction(async tx => {
      connection = Object.assign(tx, { $client: db.$client });
      const owner = randomUUID(), member = randomUUID(), unverified = randomUUID();
      for (const id of [owner, member, unverified]) {
        await tx.execute(sql`insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data,email_confirmed_at)
          values (${id}, ${id + '@example.test'}, '{}', '{"provider":"google"}',
            case when ${id !== unverified} then now() end)`);
      }
      await tx.insert(staffMembers).values({ userId: owner, role: 'super_admin' });
      const add = { mode: 'add', email: member + '@example.test', role: 'admin' } as const;
      expect(await loadStaffPage(member)).toBeNull();
      expect(await changeStaff(member, add)).toBe('forbidden');
      expect(await changeStaff(owner, { ...add, email: unverified + '@example.test' })).toBe('missing');
      expect(await changeStaff(owner, { mode: 'edit', id: owner, previous: 'admin', role: null })).toBe('invalid');
      for (const role of teamRoles) {
        expect(await changeStaff(owner, { ...add, role })).toBe('saved');
        expect(await changeStaff(owner, add)).toBe('conflict');
        expect(await loadStaffPage(member)).toMatchObject({ viewer: { role }, team: null });
        expect(await changeStaff(member, add)).toBe('forbidden');
        const remove = { mode: 'edit', id: member, previous: role, role: null } as const;
        expect(await changeStaff(owner, remove)).toBe('saved');
        expect(await changeStaff(owner, remove)).toBe('conflict');
        expect(await loadStaffPage(member)).toBeNull();
      }
      const page = await loadStaffPage(owner);
      expect(page?.team?.members).toContainEqual({ id: owner, email: owner + '@example.test', role: 'super_admin' });
      const log = await tx.select().from(staffActivity).where(eq(staffActivity.actorId, owner));
      expect(log).toHaveLength(teamRoles.length * 2);
      for (const role of teamRoles) {
        expect(log).toContainEqual(expect.objectContaining({ targetId: member, previousRole: null, nextRole: role }));
        expect(log).toContainEqual(expect.objectContaining({ targetId: member, previousRole: role, nextRole: null }));
      }
      await tx.execute(sql`update auth.users set email_confirmed_at=null where id=${owner}`);
      expect(await loadStaffPage(owner)).toBeNull();
      expect(await changeStaff(owner, add)).toBe('forbidden');
      throw rollback;
    })).rejects.toBe(rollback);
  } finally { await db.$client.end(); }
});
