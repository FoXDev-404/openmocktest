import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { chapters, questions, staffMembers } from '@/db/schema';
import { protectBankQuestions } from '@/db/question-import';
import { bankQuestion } from '@/lib/question-bank';
import { importBank, questionDetail, recordQuestion, searchBank } from '@/server/question-bank';
import { readCatalogAdmin } from '@/server/catalog-admin';
import { ensureAttemptSchema } from '../support/attempt-schema';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('previews, imports and reviews questions without leaking drafts or losing corrections', async () => {
  if (!url) throw new Error('Missing test DB');
  const db = createDb(url);
  const manager = randomUUID(), reviewer = randomUUID(), admin = randomUUID(), writer = randomUUID();
  const users = [manager, reviewer, admin, writer];
  const slug = 'bank-' + randomUUID();
  const q = bankQuestion.parse({ external_id: slug, chapter_slug: slug, text: { en: 'One plus two?' },
    options: { en: ['1', '2', '3', '4'] }, correct_index: 2 });
  const filter = { query: slug, chapter: slug, state: 'all' as const, page: 0 };
  try {
    await ensureAttemptSchema(db);
    for (const id of users) await db.execute(sql`insert into auth.users(id, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
      values (${id}, '{}', '{"provider":"google"}', now())`);
    await db.insert(staffMembers).values([
      { userId: manager, role: 'question_manager' }, { userId: reviewer, role: 'reviewer' },
      { userId: admin, role: 'admin' }, { userId: writer, role: 'content_editor' },
    ]);
    await db.insert(chapters).values({ slug, subjectKey: 'maths', nameEn: 'Arithmetic', nameHi: 'गणित', sortOrder: 1 });
    expect(await searchBank(writer, filter, db)).toBeNull();
    expect((await importBank(manager, [q], true, db)).status).toBe('saved');
    expect((await searchBank(manager, filter, db))?.rows).toHaveLength(0);
    expect((await importBank(manager, [q, { ...q, external_id: slug + '-2', chapter_slug: 'absent-' + slug }], false, db)).status).toBe('chapter');
    expect((await importBank(manager, [q], false, db)).status).toBe('saved');
    expect((await importBank(manager, [q], false, db)).status).toBe('duplicate');
    await expect(protectBankQuestions(db, [slug])).rejects.toThrow('Question Bank conflict');
    const result = await searchBank(manager, filter, db);
    const id = result?.rows[0]?.id;
    if (!id) throw new Error('Draft missing');
    expect((await readCatalogAdmin('question_manager', manager, db))?.items.some(item => item.entry?.id === id)).toBe(false);
    expect(await questionDetail(writer, id, db)).toBeNull();
    const target = async () => {
      const detail = await questionDetail(manager, id, db);
      if (!detail) throw new Error('Missing detail');
      return { id, expected: detail.expected, baseline: detail.baseline };
    };
    const first = await target();
    expect((await recordQuestion(manager, { ...first, action: 'submit' }, db)).status).toBe('saved');
    expect((await recordQuestion(manager, { ...first, action: 'save', question: q }, db)).status).toBe('conflict');
    expect((await recordQuestion(manager, { ...await target(), action: 'approve' }, db)).status).toBe('forbidden');
    expect((await recordQuestion(reviewer, { ...await target(), action: 'approve' }, db)).status).toBe('saved');
    expect(await db.select().from(questions).where(eq(questions.id, id))).toHaveLength(0);
    expect((await recordQuestion(admin, { ...await target(), action: 'publish' }, db)).status).toBe('saved');
    expect((await searchBank(admin, { ...filter, state: 'published' }, db))?.rows).toHaveLength(1);
    expect((await recordQuestion(manager, { ...await target(), action: 'save', question: { ...q, correct_index: 0 } }, db)).status).toBe('saved');
    expect((await questionDetail(reviewer, id, db))?.original?.correct_index).toBe(2);
    expect((await recordQuestion(admin, { ...await target(), action: 'publish' }, db)).status).toBe('forbidden');
  } finally {
    await db.delete(questions).where(eq(questions.externalId, slug));
    await db.delete(chapters).where(eq(chapters.slug, slug));
    for (const id of users) {
      await db.delete(staffMembers).where(eq(staffMembers.userId, id));
      await db.execute(sql`delete from auth.users where id=${id}`);
    }
    await db.$client.end();
  }
});
