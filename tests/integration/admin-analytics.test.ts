import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { createDb } from '@/db/client';
import { exams, guestGradeReceipts, mockTests, profiles, staffMembers, testAttempts } from '@/db/schema';
import { readAnalytics } from '@/server/admin-analytics';
import { ensureAttemptSchema } from '../support/attempt-schema';

vi.mock('server-only', () => ({}));
const url = process.env.TEST_DATABASE_URL;

it.skipIf(!url)('restricts reports and separates saved results, students and rolling guest receipts', async () => {
  if (!url) throw new Error('Missing test DB');
  const db = createDb(url);
  const done = new Error('rollback analytics');
  const now = new Date('2016-03-01T07:00:00Z');
  const admin = randomUUID(), owner = randomUUID(), editor = randomUUID(), first = randomUUID(), second = randomUUID();
  const examId = randomUUID(), testId = randomUUID(), synced = randomUUID();
  try {
    await ensureAttemptSchema(db);
    await expect(db.transaction(async tx => {
      const scoped = Object.assign(tx, { $client: db.$client });
      for (const user of [admin, owner, editor, first, second]) {
        await tx.execute(sql`insert into auth.users(id, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
          values (${user}, '{}', '{"provider":"google"}', now())`);
        await tx.update(profiles).set({ createdAt: new Date(user === second ? '2016-02-29T18:30:00Z' : '2015-12-01T00:00:00Z') })
          .where(eq(profiles.id, user));
      }
      await tx.insert(staffMembers).values([{ userId: admin, role: 'admin' }, { userId: owner, role: 'super_admin' },
        { userId: editor, role: 'content_editor' }]);
      await tx.insert(exams).values({ id: examId, nameEn: 'Test', nameHi: 'परीक्षा', slug: examId, groupName: 'SSC',
        defaultDurationSec: 60, defaultMarksCorrect: '2', defaultMarksWrong: '0', sortOrder: 1 });
      await tx.insert(mockTests).values({ id: testId, examId, slug: testId, setSlug: testId, titleEn: 'Test', titleHi: 'परीक्षा',
        kind: 'full', durationSec: 60, totalQuestions: 1, totalMarks: '2', marksCorrect: '2', marksWrong: '0', isPublished: true });
      for (const [i, userId, time] of [
        [1, first, '2016-02-23T18:29:59Z'], [2, first, '2016-02-23T18:30:00Z'],
        [3, first, '2016-02-29T18:29:59Z'], [4, first, '2016-02-29T18:31:00Z'],
        [5, second, '2016-02-29T18:32:00Z'], [6, admin, '2016-03-01T06:30:00Z'],
      ] as const) {
        await tx.insert(testAttempts).values({ userId, testId, clientAttemptUid: i === 5 ? synced : randomUUID(),
          lang: 'en', responsesJson: {}, chapterSummaryJson: [], score: '2', correct: 1, wrong: 0, unattempted: 0,
          accuracy: i === 5 ? '0' : '100', timeTakenSec: 10, attemptNo: i, submittedAt: new Date(time) });
      }
      await tx.insert(guestGradeReceipts).values([
        { testId, clientAttemptUid: synced, receivedAt: new Date('2016-02-29T18:30:00Z') },
        { testId, clientAttemptUid: randomUUID(), receivedAt: new Date('2016-02-29T07:00:00Z') },
      ]);
      for (const user of [first, editor]) expect(await readAnalytics(user, 7, scoped, now)).toBeNull();
      expect(await readAnalytics(admin, 8, scoped, now)).toBeNull();
      const data = await readAnalytics(admin, 7, scoped, now);
      expect(data).toMatchObject({ attempts: 4, active: 2, registrations: 1, accounts: 2, lifetime: 5, guests: 1 });
      expect(data?.daily).toHaveLength(7);
      expect(data?.daily[0]).toMatchObject({ day: '2016-02-24', attempts: 1 });
      expect(data?.daily[1]).toMatchObject({ attempts: 0, students: 0 });
      expect(data?.daily[6]).toMatchObject({ day: '2016-03-01', attempts: 2, students: 2, registrations: 1 });
      expect(data?.exams).toEqual([{ slug: examId, en: 'Test', hi: 'परीक्षा', attempts: 4, students: 2, accuracy: 75 }]);
      expect(JSON.stringify(data)).not.toContain(first);
      expect(JSON.stringify(data)).not.toContain(synced);
      expect((await readAnalytics(owner, 30, scoped, now))?.attempts).toBe(5);
      await tx.delete(staffMembers).where(eq(staffMembers.userId, admin));
      expect(await readAnalytics(admin, 7, scoped, now)).toBeNull();
      throw done;
    })).rejects.toBe(done);
  } finally { await db.$client.end(); }
});
