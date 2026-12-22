import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { profiles, staffMembers, studentChanges } from '@/db/schema';
import { studentAccounts } from '@/server/student-accounts';
import { ensureAttemptSchema } from '../support/attempt-schema';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('limits student lookup, protects staff and records only successful owner corrections', async () => {
  if (!url) throw new Error('Missing test DB');
  const db = createDb(url);
  const rollback = new Error('rollback student changes');
  try {
    await ensureAttemptSchema(db);
    await expect(db.transaction(async tx => {
      const scoped = Object.assign(tx, { $client: db.$client });
      const owner = randomUUID(), admin = randomUUID(), editor = randomUUID(), id = randomUUID();
      for (const user of [owner, admin, editor, id]) {
        await tx.execute(sql`insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data,email_confirmed_at)
          values (${user},${user + '@example.test'},'{}','{"provider":"google"}',now())`);
        await tx.update(profiles).set({ displayName: 'Student ' + id }).where(eq(profiles.id, user));
      }
      await tx.insert(staffMembers).values([{ userId: owner, role: 'super_admin' }, { userId: admin, role: 'admin' },
        { userId: editor, role: 'content_editor' }]);
      const list = { mode: 'list', query: id.toUpperCase(), page: 0 };
      const view = { mode: 'view', id };
      const save = { mode: 'save', id, previousName: 'Student ' + id, previousLang: 'en', name: ' आशा ', lang: 'hi' };
      const run = (actor: string, input: unknown) => studentAccounts(actor, input, scoped);
      for (const user of [id, editor]) {
        for (const input of [list, view, save]) expect(await run(user, input)).toEqual({ mode: 'error' });
      }
      expect(await run(admin, list)).toMatchObject({ rows: [{ id }] });
      expect(await run(admin, { ...list, query: id + '@example.test' })).toMatchObject({ rows: [{ id }] });
      expect(await run(admin, view)).toMatchObject({ editable: false, changes: [] });
      expect(await run(admin, save)).toEqual({ mode: 'error' });
      for (const input of [{ ...view, id: admin }, { ...save, id: admin }, { ...save, role: 'admin' },
        { ...save, name: ' ' }, { ...save, lang: 'fr' }, { ...save, name: 'a'.repeat(81) }]) {
        expect(await run(owner, input)).toEqual({ mode: 'error' });
      }
      expect(await run(owner, save)).toMatchObject({ editable: true, student: { name: 'आशा', lang: 'hi' },
        changes: [{ name: true, lang: true, by: owner + '@example.test' }] });
      expect(await run(owner, save)).toEqual({ mode: 'stale' });
      expect(await run(owner, { ...save, previousName: 'आशा', previousLang: 'hi' })).toEqual({ mode: 'unchanged' });
      expect(await tx.select().from(studentChanges).where(eq(studentChanges.studentId, id))).toHaveLength(1);
      await tx.delete(staffMembers).where(eq(staffMembers.userId, owner));
      expect(await run(owner, view)).toEqual({ mode: 'error' });
      expect(await run(owner, save)).toEqual({ mode: 'error' });
      throw rollback;
    })).rejects.toBe(rollback);
  } finally { await db.$client.end(); }
});
