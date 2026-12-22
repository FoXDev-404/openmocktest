import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { chapters, dailyQuizzes, exams, examSections, mockTests, mockTestQuestions, questions, staffMembers } from '@/db/schema';
import { DAILY_QUIZ_SUBJECTS, addDaysIso } from '@/lib/daily-quiz-schedule';
import { checkDailyQuizAnswer, istDateString, loadDailyQuiz } from '@/server/daily-quiz';
import { changeQuiz, quizWorkspace } from '@/server/quiz-calendar';
import { ensureAttemptSchema } from '../support/attempt-schema';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('checks reviewed pairs again and schedules one private quiz at midnight IST', async () => {
  if (!url) throw new Error('No test DB');
  const db = createDb(url);
  const done = new Error('rollback calendar');
  const manager = randomUUID(), reviewer = randomUUID(), admin = randomUUID(), editor = randomUUID();
  const date = addDaysIso(istDateString(), 42);
  try {
    await ensureAttemptSchema(db);
    await expect(db.transaction(async tx => {
      const scoped = Object.assign(tx, { $client: db.$client });
      for (const id of [manager, reviewer, admin, editor]) {
        await tx.execute(sql`insert into auth.users(id,raw_user_meta_data,raw_app_meta_data,email_confirmed_at)
          values (${id}, '{}', '{"provider":"google"}', now())`);
      }
      await tx.insert(staffMembers).values([{ userId: manager, role: 'question_manager' }, { userId: admin, role: 'admin' },
        { userId: reviewer, role: 'reviewer' }, { userId: editor, role: 'content_editor' }]);
      const examId = randomUUID(), sectionId = randomUUID();
      await tx.insert(exams).values({ id: examId, nameEn: 'Quiz', nameHi: 'क्विज़', slug: examId, groupName: 'SSC',
        defaultDurationSec: 60, defaultMarksCorrect: '2', defaultMarksWrong: '0', sortOrder: 1 });
      await tx.insert(examSections).values({ id: sectionId, examId, code: 'A', subjectKey: 'gk', nameEn: 'GK',
        nameHi: 'ज्ञान', topicsEn: 'GK', topicsHi: 'ज्ञान', questionCount: 3, sortOrder: 1 });
      const ids = DAILY_QUIZ_SUBJECTS.map(() => randomUUID());
      await tx.insert(chapters).values(DAILY_QUIZ_SUBJECTS.map((subjectKey, i) => ({
        id: ids[i], slug: examId + subjectKey, subjectKey, nameEn: subjectKey, nameHi: 'अध्याय', sortOrder: i,
      })));
      for (const language of ['en', 'hi'] as const) {
        const testId = randomUUID();
        await tx.insert(mockTests).values({ id: testId, examId, language, slug: testId, setSlug: testId, titleEn: 'Quiz',
          titleHi: 'क्विज़', kind: 'pyq_shift', durationSec: 60, totalQuestions: 3, totalMarks: '6',
          marksCorrect: '2', marksWrong: '0', isPublished: true });
        for (const [i, chapterId] of ids.entries()) {
          const questionId = randomUUID(), options = ['1','2','3','4'];
          await tx.insert(questions).values({ id: questionId, chapterId, externalId: examId + '-' + language + '-q' + i,
            textEn: 'One plus one?', textHi: 'एक और एक?', optionsEn: options, optionsHi: options, correctIndex: 1,
            explanationEn: 'Two', explanationHi: 'दो', status: 'published' });
          await tx.insert(mockTestQuestions).values({ testId, questionId, position: i + 1, sectionId });
        }
      }
      const read = () => quizWorkspace(manager, { date }, scoped);
      const first = await read();
      if (!first) throw new Error('No calendar');
      expect(await quizWorkspace(editor, { date }, scoped)).toBeNull();
      const picks = DAILY_QUIZ_SUBJECTS.map(subject => {
        const row = first.choices.find(q => q.subject === subject);
        if (!row) throw new Error('No candidate for ' + subject);
        return { key: row.key, digest: row.digest };
      });
      const action = async (actor: string, action: string, extra = {}) => changeQuiz(actor,
        { action, date, expected: (await read())?.expected, ...extra }, scoped);
      expect(await action(manager, 'save', { picks })).toBe('saved');
      const other = await quizWorkspace(manager, { date: addDaysIso(date, 1) }, scoped);
      expect(other?.choices.some(item => picks.some(p => p.key === item.key))).toBe(false);
      expect(await action(manager, 'submit')).toBe('saved');
      expect(await action(admin, 'publish')).toBe('forbidden');
      expect(await action(reviewer, 'approve')).toBe('saved');
      const approved = await read();
      const publish = () => changeQuiz(admin, { date, expected: approved?.expected, action: 'publish' }, scoped);
      const source = picks[0]?.key.replace(/-q(\d+)$/, '-en-q$1');
      if (!source) throw new Error('Missing source');
      const filter = eq(questions.externalId, source);
      const [original] = await tx.select().from(questions).where(filter);
      if (!original) throw new Error('Missing original');
      await tx.update(questions).set({ textEn: 'Changed' }).where(filter);
      expect(await publish()).toBe('conflict');
      await tx.update(questions).set({ textEn: original.textEn }).where(filter);
      expect(await publish()).toBe('saved');
      expect(await publish()).not.toBe('saved');
      const published = await read();
      expect(published?.choices).toHaveLength(3);
      expect(published?.allowed).toEqual([]);
      expect(await tx.select().from(dailyQuizzes).where(eq(dailyQuizzes.quizDate, date))).toHaveLength(1);
      const midnight = new Date(date + 'T00:00:00+05:30');
      expect((await loadDailyQuiz(new Date(midnight.getTime() - 1), scoped))?.quizDate).not.toBe(date);
      const quiz = await loadDailyQuiz(midnight, scoped);
      expect(quiz?.quizDate).toBe(date);
      expect(quiz?.questions.map(q => q.subjectKey)).toEqual(DAILY_QUIZ_SUBJECTS);
      const question = quiz?.questions[0];
      if (!question) throw new Error('No published quiz');
      expect(question).not.toHaveProperty('correctIndex');
      expect(question).not.toHaveProperty('explanationEn');
      expect(await checkDailyQuizAnswer({ questionId: question.id, selected: 1 }, scoped)).toMatchObject({ ok: false, status: 404 });
      throw done;
    })).rejects.toBe(done);
  } finally { await db.$client.end(); }
});
