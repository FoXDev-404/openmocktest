import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { staffMembers, typingPassages } from '@/db/schema';
import { changePassage, livePassage, passageWorkspace } from '@/server/typing-editor';
import { recordTypingScore } from '@/server/user-data';
import { ensureAttemptSchema } from '../support/attempt-schema';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('publishes independently reviewed passages without changing the text of an active run', async () => {
  if (!url) throw new Error('Missing test database');
  const db = createDb(url);
  const done = new Error('rollback passage test');
  const writer = randomUUID(), reviewer = randomUUID(), admin = randomUUID(), manager = randomUUID();
  try {
    await ensureAttemptSchema(db);
    await expect(db.transaction(async tx => {
      const scoped = Object.assign(tx, { $client: db.$client });
      for (const id of [writer, reviewer, admin, manager]) {
        await tx.execute(sql`insert into auth.users(id, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
          values (${id}, '{}', '{"provider":"google"}', now())`);
      }
      await tx.insert(staffMembers).values([{ userId: writer, role: 'content_editor' }, { userId: reviewer, role: 'reviewer' },
        { userId: admin, role: 'admin' }, { userId: manager, role: 'question_manager' }]);
      expect(await passageWorkspace(manager, 'en', scoped)).toBeNull();
      async function release(lang: 'en' | 'hi', text: string) {
        const previous = await livePassage(scoped, lang);
        const read = async () => (await passageWorkspace(writer, lang, scoped))?.history[0];
        const send = async (actor: string, action: string, extra = {}) => changePassage(actor, {
          lang, action, expected: (await read())?.id ?? null, ...extra,
        }, scoped);
        const input = { passage: { text, difficulty: 2 } };
        expect(await send(manager, 'save', input)).toBe('forbidden');
        expect(await send(writer, 'save', input)).toBe('saved');
        expect(await tx.select().from(typingPassages).where(eq(typingPassages.text, text))).toHaveLength(0);
        expect(await send(writer, 'submit')).toBe('saved');
        expect(await send(writer, 'approve')).toBe('forbidden');
        expect(await send(admin, 'publish')).toBe('forbidden');
        expect(await send(reviewer, 'return', { reason: 'Verify spelling' })).toBe('saved');
        expect(await send(writer, 'save', input)).toBe('saved');
        expect(await send(writer, 'submit')).toBe('saved');
        expect(await send(reviewer, 'approve')).toBe('saved');
        expect(await livePassage(scoped, lang)).toEqual(previous);
        const approved = await read();
        expect(await send(admin, 'publish')).toBe('published');
        expect(await send(admin, 'publish', { expected: approved?.id })).toBe('conflict');
        const live = await livePassage(scoped, lang);
        if (!live) throw new Error('No published passage');
        expect(live.text).toBe(text);
        return live;
      }
      const first = await release('en', 'First test');
      const hindi = await release('hi', 'सरल अभ्यास');
      const second = await release('en', 'Second run');
      expect(second.id).not.toBe(first.id);
      expect(await livePassage(scoped, 'hi')).toEqual(hindi);
      expect(await recordTypingScore(writer, { passageId: first.id, text: first.text, elapsedMs: 6000 }, scoped))
        .toMatchObject({ ok: true, data: { wpm: 20, accuracy: 100 } });
      expect(await recordTypingScore(writer, { passageId: hindi.id, text: hindi.text, elapsedMs: 6000 }, scoped))
        .toMatchObject({ ok: true, data: { accuracy: 100 } });
      throw done;
    })).rejects.toBe(done);
  } finally { await db.$client.end(); }
});
