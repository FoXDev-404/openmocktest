import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { chapters, exams, examSections, mockTests, mockTestQuestions, questions, staffMembers } from '@/db/schema';
import { reportInput } from '@/lib/question-report';
import { bankQuestion } from '@/lib/question-bank';
import { questionDetail, recordQuestion } from '@/server/question-bank';
import { manageReport, reportInbox, submitReport } from '@/server/question-reports';
import { ensureAttemptSchema } from '../support/attempt-schema';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('deduplicates guest reports and moves verified corrections through independent review', async () => {
  if (!url) throw new Error('Missing test database');
  const db = createDb(url);
  const done = new Error('rollback reports');
  const manager = randomUUID(), reviewer = randomUUID(), admin = randomUUID(), owner = randomUUID(), editor = randomUUID();
  const examId = randomUUID(), sectionId = randomUUID(), testId = randomUUID(), chapterId = randomUUID(), id = randomUUID();
  try {
    await ensureAttemptSchema(db);
    await expect(db.transaction(async tx => {
      const scoped = Object.assign(tx, { $client: db.$client });
      const [privileges] = await tx.execute(sql`select relrowsecurity as protected,
        has_table_privilege('anon',oid,'SELECT') as anon_read, has_table_privilege('authenticated',oid,'INSERT') as user_write
        from pg_class where oid = 'public.question_reports'::regclass`);
      expect(privileges).toMatchObject({ protected: true, anon_read: false, user_write: false });
      for (const user of [manager, reviewer, admin, owner, editor]) {
        await tx.execute(sql`insert into auth.users(id,raw_user_meta_data,raw_app_meta_data,email_confirmed_at)
          values (${user}, '{}', '{"provider":"google"}', now())`);
      }
      await tx.insert(staffMembers).values([{ userId: manager, role: 'question_manager' }, { userId: admin, role: 'admin' },
        { userId: owner, role: 'super_admin' }, { userId: reviewer, role: 'reviewer' }, { userId: editor, role: 'content_editor' }]);
      await tx.insert(exams).values({ id: examId, slug: 'ssc-gd', nameEn: 'SSC GD', nameHi: 'एसएससी', groupName: 'SSC',
        defaultDurationSec: 60, defaultMarksCorrect: '2', defaultMarksWrong: '0', sortOrder: 1 }).onConflictDoNothing();
      const [exam] = await tx.select().from(exams).where(eq(exams.slug, 'ssc-gd'));
      if (!exam) throw new Error('Missing exam');
      await tx.insert(examSections).values({ id: sectionId, examId: exam.id, code: 'A', subjectKey: 'maths', nameEn: 'Maths',
        nameHi: 'गणित', topicsEn: 'Maths', topicsHi: 'गणित', questionCount: 1, sortOrder: 1 });
      await tx.insert(chapters).values({ id: chapterId, slug: 'math-' + id, subjectKey: 'maths', nameEn: 'Maths', nameHi: 'गणित', sortOrder: 1 });
      await tx.insert(mockTests).values({ id: testId, examId: exam.id, slug: testId, setSlug: testId, titleEn: 'Test', titleHi: 'टेस्ट',
        kind: 'full', durationSec: 60, totalQuestions: 1, totalMarks: '2', marksCorrect: '2', marksWrong: '0', isPublished: true });
      await tx.insert(questions).values({ id, chapterId, externalId: id, textEn: 'One plus two?', optionsEn: ['1','2','3','4'],
        correctIndex: 1, status: 'published' });
      await tx.insert(mockTestQuestions).values({ testId, questionId: id, position: 1, sectionId });
      const report = reportInput.parse({ exam: 'ssc-gd', paper: testId, questionNo: '1', lang: 'en', id,
        details: 'Please check the answer', issueType: 'Incorrect Answer Key' });
      await submitReport(report, scoped);
      await submitReport(report, scoped);
      await submitReport({ ...report, questionNo: '9' }, scoped);
      const query = { state: 'new', issue: report.issueType, page: 0 };
      expect(await reportInbox(editor, query, scoped)).toBeNull();
      const items = (await reportInbox(manager, query, scoped))?.items.filter(item => item.report.paper === testId);
      expect(items).toHaveLength(2);
      expect(items?.find(item => item.report.questionNo === '9')?.questionId).toBeNull();
      const verified = items?.find(item => item.questionId === id);
      if (!verified) throw new Error('No verified report');
      const command = { id: verified.id, revision: 0, action: 'correction', note: '' };
      expect(await manageReport(reviewer, command, scoped)).toBe('forbidden');
      expect(await manageReport(manager, command, scoped)).toBe('saved');
      expect(await manageReport(manager, command, scoped)).toBe('conflict');
      const read = () => questionDetail(manager, id, scoped);
      const draft = await read();
      if (!draft) throw new Error('No draft');
      expect(draft.question.text.en).toBe('One plus two?');
      expect(draft.allowed).toEqual(['save']);
      const save = { id, expected: draft.expected, baseline: draft.baseline };
      expect((await recordQuestion(owner, { ...save, action: 'direct' }, scoped)).status).toBe('forbidden');
      const question = bankQuestion.parse({ ...draft.question, correct_index: 2 });
      expect((await recordQuestion(manager, { ...save, action: 'save', question }, scoped)).status).toBe('saved');
      for (const [actor, action] of [[manager,'submit'],[reviewer,'approve'],[admin,'publish']] as const) {
        const current = await read();
        if (!current) throw new Error('Missing revision');
        expect(current.original?.correct_index).toBe(1);
        expect((await recordQuestion(actor, { id, action, expected: current.expected, baseline: current.baseline }, scoped)).status).toBe('saved');
      }
      expect((await read())?.original?.correct_index).toBe(2);
      expect(await manageReport(admin, { ...command, revision: 1, action: 'resolved', note: 'Published key C' }, scoped)).toBe('saved');
      expect(await manageReport(admin, { ...command, revision: 2, action: 'reopen' }, scoped)).toBe('saved');
      throw done;
    })).rejects.toBe(done);
  } finally { await db.$client.end(); }
});
