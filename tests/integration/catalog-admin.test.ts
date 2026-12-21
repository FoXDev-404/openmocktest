import { randomUUID } from 'node:crypto';
import { ensureAttemptSchema } from '../support/attempt-schema';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { chapters, exams, examSections, staffMembers } from '@/db/schema';
import { catalogCommand, type CatalogEntry } from '@/lib/catalog-admin';
import { readCatalogAdmin, recordCatalogAction } from '@/server/catalog-admin';

vi.mock('server-only', () => ({}));

const url = process.env.TEST_DATABASE_URL;
it.skipIf(!url)('protects catalog drafts, checks the live baseline and publishes only reviewed changes', async () => {
  if (!url) throw new Error('Missing test database');
  const db = createDb(url);
  const manager = randomUUID(), reviewer = randomUUID(), publisher = randomUUID(), owner = randomUUID();
  const accounts = [manager, reviewer, publisher, owner];
  const id = randomUUID();
  const exam: CatalogEntry = {
    kind: 'exam', id, slug: 'fixture-' + id, nameEn: 'Test exam', nameHi: 'परीक्षा', groupName: 'SSC',
    defaultDurationSec: 900, defaultMarksCorrect: '2', defaultMarksWrong: '0.25', isActive: true, sortOrder: 1,
  };
  const base = { id, expected: null, baseline: '' };
  const save = catalogCommand.parse({ ...base, action: 'save', content: exam });
  const read = async (target = id) => (await readCatalogAdmin('question_manager', manager, db))
    ?.items.find(item => item.entry?.id === target);
  const next = async (actor: string, action: string, target = id) => {
    const item = await read(target);
    const command = catalogCommand.parse({ id: target, action, expected: item?.event?.id,
      baseline: item?.baseline, ...(action === 'return' && { reason: 'Check the name' }) });
    return recordCatalogAction(actor, command, db);
  };
  try {
    await ensureAttemptSchema(db);
    for (const user of accounts) {
      await db.execute(sql`insert into auth.users(id, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
        values (${user}, '{}', '{"provider":"google"}', now())`);
    }
    await db.insert(staffMembers).values([
      { userId: manager, role: 'question_manager' }, { userId: reviewer, role: 'reviewer' },
      { userId: publisher, role: 'admin' }, { userId: owner, role: 'super_admin' },
    ]);
    expect((await recordCatalogAction(reviewer, save, db)).status).toBe('forbidden');
    expect((await recordCatalogAction(manager, save, db)).status).toBe('saved');
    expect((await recordCatalogAction(manager, save, db)).status).toBe('conflict');
    expect((await next(publisher, 'publish')).status).toBe('forbidden');
    expect((await next(manager, 'submit')).status).toBe('saved');
    expect((await next(reviewer, 'return')).status).toBe('saved');
    const resave = async () => recordCatalogAction(manager, { ...save, expected: (await read())?.event?.id ?? null }, db);
    await resave();
    await next(manager, 'submit');
    await next(reviewer, 'approve');
    await resave();
    expect((await next(publisher, 'publish')).status).toBe('forbidden');
    expect((await read())?.live).toBeUndefined();
    await next(manager, 'submit');
    await next(reviewer, 'approve');
    expect((await next(publisher, 'publish')).status).toBe('saved');
    const published = await read();
    expect(published?.live?.nameHi).toBe(exam.nameHi);
    const common = { nameEn: 'Arithmetic', nameHi: 'अंकगणित', subjectKey: 'maths', sortOrder: 2 };
    for (const content of [
      { ...common, kind: 'section', examId: id, code: 'A', topicsEn: 'Ratio', topicsHi: 'अनुपात', questionCount: 10 },
      { ...common, kind: 'chapter', slug: exam.slug },
    ]) {
      const target = randomUUID();
      const draft = catalogCommand.parse({ ...base, id: target, action: 'save', content: { ...content, id: target } });
      expect((await recordCatalogAction(manager, draft, db)).status).toBe('saved');
      expect((await next(owner, 'direct', target)).status).toBe('saved');
      expect((await read(target))?.live).toMatchObject(content);
    }
    await db.update(exams).set({ nameEn: 'External import' }).where(eq(exams.id, id));
    expect((await recordCatalogAction(manager, { ...save, expected: published?.event?.id ?? null,
      baseline: published?.baseline ?? '' }, db)).status).toBe('conflict');
  } finally {
    await db.delete(examSections).where(eq(examSections.examId, id));
    await db.delete(exams).where(eq(exams.id, id));
    await db.delete(chapters).where(eq(chapters.slug, exam.slug));
    for (const user of accounts) {
      await db.delete(staffMembers).where(eq(staffMembers.userId, user));
      await db.execute(sql`delete from auth.users where id=${user}`);
    }
    await db.$client.end();
  }
});
