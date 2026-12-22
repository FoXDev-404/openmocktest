import { randomUUID } from 'node:crypto';
import { eq, inArray, sql } from 'drizzle-orm';
import { it, expect, vi } from 'vitest';
import { ensureAttemptSchema } from '../support/attempt-schema';
import { createDb } from '@/db/client';
import { chapters, exams, examSections, mockTests, mockTestQuestions, questions, staffMembers } from '@/db/schema';
import { listPapers, loadPaperDraft, pickQuestions, storePaperDraft } from '@/server/paper-builder';
import { readCatalogAdmin, recordCatalogAction } from '@/server/catalog-admin';
import { questionDetail } from '@/server/question-bank';
import type { PaperDraft } from '@/lib/paper-builder';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('assembles ordered, private mock and shift drafts without touching public papers', async () => {
  if (!url) throw new Error('Missing test database');
  const db = createDb(url);
  const manager = randomUUID(), reviewer = randomUUID(), editor = randomUUID();
  const examId = randomUUID(), sectionId = randomUUID(), chapterId = randomUUID();
  const slug = 'paper-' + randomUUID();
  const first = randomUUID(), second = randomUUID(), unpublished = randomUUID();
  const paper: PaperDraft = {
    id: randomUUID(), kind: 'paper', paperKind: 'pyq_shift', examId, slug, setSlug: slug,
    titleEn: 'Test', titleHi: 'परीक्षा', language: 'en', durationSec: 600,
    marksCorrect: '2', marksWrong: '0.25', sourceLabel: 'Shift 1', sections: [{ sectionId, ids: [second, first] }],
  };
  const input = { paper, baseline: '', expected: null };
  const liveId = randomUUID();
  try {
    await ensureAttemptSchema(db);
    for (const actor of [manager, reviewer, editor]) {
      await db.execute(sql`insert into auth.users(id, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
        values (${actor}, '{}', '{"provider":"google"}', now())`);
    }
    await db.insert(staffMembers).values([
      { userId: manager, role: 'question_manager' }, { userId: reviewer, role: 'reviewer' },
      { userId: editor, role: 'content_editor' },
    ]);
    await db.insert(exams).values({ id: examId, slug, nameEn: 'Test', nameHi: 'परीक्षा', groupName: 'SSC',
      defaultDurationSec: 600, defaultMarksCorrect: '2', defaultMarksWrong: '0.25', sortOrder: 1 });
    await db.insert(examSections).values({ id: sectionId, examId, code: 'A', subjectKey: 'maths',
      nameEn: 'Maths', nameHi: 'गणित', topicsEn: 'Ratio', topicsHi: 'अनुपात', sortOrder: 1, questionCount: 2 });
    await db.insert(chapters).values({ id: chapterId, slug, subjectKey: 'maths', nameEn: 'Ratio', nameHi: 'अनुपात', sortOrder: 1 });
    for (const id of [first, second, unpublished]) {
      await db.insert(questions).values({ id, externalId: id, chapterId, textEn: 'One plus one?',
        optionsEn: ['1','2','3','4'], correctIndex: 1, explanationEn: 'Secret', sourceExam: 'Private',
        status: id === unpublished ? 'draft' : 'published' });
    }
    const picks = await pickQuestions(manager, { sectionId, query: 'one', chapter: slug, page: 0, language: 'en' }, db);
    expect(picks?.rows).toHaveLength(2);
    expect(JSON.stringify(picks)).not.toMatch(/correctIndex|explanation|sourceExam|Secret|Private/);
    expect(await listPapers(editor, db)).toBeNull();
    expect((await storePaperDraft(reviewer, input, db)).status).toBe('forbidden');
    for (const group of [{ sectionId: randomUUID(), ids: [first] }, { sectionId, ids: [unpublished] }]) {
      expect((await storePaperDraft(manager, { ...input, paper: { ...paper, sections: [group] } }, db)).status).toBe('invalid');
    }
    const saved = await storePaperDraft(manager, input, db);
    if (saved.status !== 'saved') throw new Error(saved.status);
    expect((await storePaperDraft(manager, input, db)).status).toBe('conflict');
    expect((await storePaperDraft(manager, { ...input, paper: { ...paper, id: randomUUID() } }, db)).status).toBe('duplicate');
    const draft = await loadPaperDraft(reviewer, paper.id, db);
    expect(draft?.items.map(row => row.id)).toEqual([second, first]);
    expect(JSON.stringify(draft)).not.toMatch(/correctIndex|explanation|sourceExam/);
    expect(await loadPaperDraft(editor, paper.id, db)).toBeNull();
    expect(await questionDetail(manager, paper.id, db)).toBeNull();
    expect((await readCatalogAdmin('question_manager', manager, db))?.items.some(item => item.entry?.id === paper.id)).toBe(false);
    expect((await recordCatalogAction(manager, { id: paper.id, expected: saved.expected, baseline: '', action: 'submit' }, db)).status).toBe('invalid');
    expect(await db.select().from(mockTests).where(eq(mockTests.id, paper.id))).toHaveLength(0);
    await db.insert(mockTests).values({ id: liveId, examId, slug: slug + '-mock', setSlug: 'mock',
      kind: 'full', titleEn: 'Original', titleHi: 'मॉक', marksCorrect: '2', marksWrong: '0.25',
      totalQuestions: 2, totalMarks: '4', durationSec: 600, isPublished: false });
    await db.insert(mockTestQuestions).values({ testId: liveId, sectionId, position: 1, questionId: first });
    const original = await loadPaperDraft(manager, liveId, db);
    if (!original) throw new Error('Missing paper');
    expect((await storePaperDraft(manager, { expected: null, baseline: original.baseline,
      paper: { ...original.paper, titleEn: 'Revised' } }, db)).status).toBe('saved');
    expect((await db.select().from(mockTests).where(eq(mockTests.id, liveId)))[0]?.titleEn).toBe('Original');
    await db.update(mockTests).set({ titleEn: 'Reimported' }).where(eq(mockTests.id, liveId));
    expect((await loadPaperDraft(manager, liveId, db))?.stale).toBe(true);
  } finally {
    await db.delete(mockTests).where(eq(mockTests.id, liveId));
    await db.delete(questions).where(inArray(questions.id, [first, second, unpublished]));
    await db.delete(chapters).where(eq(chapters.id, chapterId));
    await db.delete(examSections).where(eq(examSections.id, sectionId));
    await db.delete(exams).where(eq(exams.id, examId));
    for (const id of [manager, reviewer, editor]) {
      await db.delete(staffMembers).where(eq(staffMembers.userId, id));
      await db.execute(sql`delete from auth.users where id=${id}`);
    }
    await db.$client.end();
  }
});
