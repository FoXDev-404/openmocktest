import { randomUUID } from 'node:crypto';
import { eq, inArray, sql } from 'drizzle-orm';
import { it, expect, vi } from 'vitest';
import { ensureAttemptSchema } from '../support/attempt-schema';
import { protectManagedPapers } from '@/db/question-import';
import { createDb } from '@/db/client';
import { chapters, exams, examSections, mockTests, mockTestQuestions, questions, staffMembers } from '@/db/schema';
import { openPaper, attemptPaper } from '@/server/paper-versions';
import { catalogBuilds } from '@/db/schema';
import { reviewPaper, listPapers, loadPaperDraft, pickQuestions, storePaperDraft } from '@/server/paper-builder';
import { readCatalogAdmin, recordCatalogAction } from '@/server/catalog-admin';
import { questionDetail } from '@/server/question-bank';
import type { PaperDraft } from '@/lib/paper-builder';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('assembles ordered, private mock and shift drafts without touching public papers', async () => {
  if (!url) throw new Error('Missing test database');
  const db = createDb(url);
  const manager = randomUUID(), reviewer = randomUUID(), editor = randomUUID(), publisher = randomUUID();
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
    for (const actor of [manager, reviewer, editor, publisher]) {
      await db.execute(sql`insert into auth.users(id, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
        values (${actor}, '{}', '{"provider":"google"}', now())`);
    }
    await db.insert(staffMembers).values([
      { userId: manager, role: 'question_manager' }, { userId: reviewer, role: 'reviewer' },
      { userId: publisher, role: 'admin' }, { userId: editor, role: 'content_editor' },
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
    expect(draft?.source).toBeNull();
    expect(draft?.items.map(row => row.id)).toEqual([second, first]);
    expect(JSON.stringify(draft)).not.toMatch(/correctIndex|explanation|sourceExam/);
    expect(await loadPaperDraft(editor, paper.id, db)).toBeNull();
    expect(await questionDetail(manager, paper.id, db)).toBeNull();
    expect((await readCatalogAdmin('question_manager', manager, db))?.items.some(item => item.entry?.id === paper.id)).toBe(false);
    expect((await recordCatalogAction(manager, { id: paper.id, expected: saved.expected, baseline: '', action: 'submit' }, db)).status).toBe('invalid');
    expect(await db.select().from(mockTests).where(eq(mockTests.id, paper.id))).toHaveLength(0);
    // Roll back the immutable versions and attempt bindings with the test transaction.
    const done = new Error('rollback test releases');
    await expect(db.transaction(async tx => {
      const scoped = Object.assign(tx, { $client: db.$client });
      const read = async () => {
        const data = await loadPaperDraft(manager, paper.id, scoped);
        if (!data) throw new Error('Paper not found');
        return data;
      };
      const act = async (user: string, action: string, reason?: string) => {
        const { expected, stamp, baseline } = await read();
        return reviewPaper(user, { id: paper.id, expected, stamp, baseline, action, ...(reason && { reason }) }, scoped);
      };
      const save = async (draft: PaperDraft) => {
        const { expected, baseline } = await read();
        expect((await storePaperDraft(manager, { expected, baseline, paper: draft }, scoped)).status).toBe('saved');
      };
      expect((await act(publisher, 'publish')).status).toBe('forbidden');
      await save({ ...paper, sections: [{ sectionId, ids: [first] }] });
      const partial = await read();
      expect((await reviewPaper(manager, { action: 'submit', id: paper.id, expected: partial.expected,
        baseline: partial.baseline, stamp: partial.stamp, source: { language: 'en', sourceLabel: paper.sourceLabel,
          questions: [{ id: first, sectionCode: 'A', chapterSlug: slug }] } }, scoped)).status).toBe('invalid');
      expect((await act(manager, 'submit')).status).toBe('invalid');
      await save({ ...paper, sourceLabel: '' });
      expect((await act(manager, 'submit')).status).toBe('invalid');
      await save(paper);
      expect((await act(manager, 'submit')).status).toBe('saved');
      expect((await act(manager, 'approve')).status).toBe('forbidden');
      expect((await act(reviewer, 'return')).status).toBe('invalid');
      expect((await act(reviewer, 'return', 'Check title')).status).toBe('saved');
      expect((await read()).reason).toBe('Check title');
      await save(paper);
      expect((await act(manager, 'submit')).status).toBe('saved');
      expect((await act(reviewer, 'approve')).status).toBe('saved');
      await tx.update(questions).set({ correctIndex: 2 }).where(eq(questions.id, first));
      expect((await act(publisher, 'publish')).status).toBe('conflict');
      await save(paper);
      expect((await act(manager, 'submit')).status).toBe('saved');
      expect((await act(reviewer, 'approve')).status).toBe('saved');
      expect(await act(publisher, 'publish')).toEqual({ status: 'saved', invalidate: { exams: [slug], papers: [slug] } });
      const published = await read();
      expect(published.stale).toBe(false);
      expect(published.source).toBeNull();
      expect(await tx.select().from(catalogBuilds).where(eq(catalogBuilds.eventId, published.expected ?? ''))).toHaveLength(1);
      const start = await openPaper(scoped, slug);
      if (!start) throw new Error('New paper did not open');
      expect(start.paper.questions.map(q => q.id)).toEqual([second, first]);
      expect(JSON.stringify(start.paper)).not.toMatch(/correctIndex|explanation|sourceExam/);
      expect((await act(reviewer, 'withdraw')).status).toBe('forbidden');
      expect((await act(manager, 'withdraw')).status).toBe('saved');
      expect((await read()).published).toBe(true);
      expect((await act(reviewer, 'approve')).status).toBe('saved');
      expect((await act(publisher, 'publish')).status).toBe('saved');
      expect(await openPaper(scoped, slug)).toBeNull();
      await expect(protectManagedPapers(scoped, [slug])).rejects.toThrow('Paper Builder conflict');
      expect((await attemptPaper(scoped, slug, start.clientAttemptUid))?.questions).toHaveLength(2);
      await save({ ...paper, titleEn: 'New edition' });
      await act(manager, 'submit');
      await act(reviewer, 'approve');
      expect((await act(publisher, 'publish')).status).toBe('saved');
      expect((await openPaper(scoped, slug))?.paper.test.titleEn).toBe('New edition');
      expect((await openPaper(scoped, slug, start.clientAttemptUid))?.paper.test.titleEn).toBe('Test');
      throw done;
    })).rejects.toBe(done);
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
    for (const id of [manager, reviewer, editor, publisher]) {
      await db.delete(staffMembers).where(eq(staffMembers.userId, id));
      await db.execute(sql`delete from auth.users where id=${id}`);
    }
    await db.$client.end();
  }
});
