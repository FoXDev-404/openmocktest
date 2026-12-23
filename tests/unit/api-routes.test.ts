import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  deleteUser: vi.fn(),
  revalidateTag: vi.fn(),
  getCachedPaperBySlug: vi.fn(),
  readPublicPaper: vi.fn(),
  readPublicPaperRaw: vi.fn(),
  refreshPublicPaper: vi.fn(),
  invalidateCatalogKvCaches: vi.fn(),
  gradeGuestAttempt: vi.fn(),
  submitUserAttempt: vi.fn(),
  syncUserAttempt: vi.fn(),
  getUserAttemptById: vi.fn(),
  getDashboardSummary: vi.fn(),
  upsertBookmark: vi.fn(),
  deleteBookmark: vi.fn(),
  updateProfileFields: vi.fn(),
  recordTypingScore: vi.fn(),
  loadDailyQuiz: vi.fn(),
  checkDailyQuizAnswer: vi.fn(),
  recordDailyQuizAttempt: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  adminClient: () => ({ auth: { admin: { deleteUser: mocks.deleteUser } } }),
}));

vi.mock('next/cache', () => ({
  revalidateTag: mocks.revalidateTag,
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));

vi.mock('@/server/auth', () => ({
  requireUser: mocks.requireUser,
}));

vi.mock('@/server/public-paper-cache', () => ({
  readPublicPaper: mocks.readPublicPaper,
  readPublicPaperRaw: mocks.readPublicPaperRaw,
  refreshPublicPaper: mocks.refreshPublicPaper,
  invalidateCatalogKvCaches: mocks.invalidateCatalogKvCaches,
}));

vi.mock('@/server/papers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/papers')>();
  return {
    ...actual,
    getCachedPaperBySlug: mocks.getCachedPaperBySlug,
  };
});

vi.mock('@/server/attempts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/attempts')>();
  return {
    ...actual,
    gradeGuestAttempt: mocks.gradeGuestAttempt,
    submitUserAttempt: mocks.submitUserAttempt,
    syncUserAttempt: mocks.syncUserAttempt,
    getUserAttemptById: mocks.getUserAttemptById,
  };
});

vi.mock('@/server/dashboard', () => ({
  getDashboardSummary: mocks.getDashboardSummary,
}));

vi.mock('@/server/user-data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/user-data')>();
  return {
    ...actual,
    upsertBookmark: mocks.upsertBookmark,
    deleteBookmark: mocks.deleteBookmark,
    updateProfileFields: mocks.updateProfileFields,
    recordTypingScore: mocks.recordTypingScore,
  };
});

vi.mock('@/server/daily-quiz', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/daily-quiz')>();
  return {
    ...actual,
    loadDailyQuiz: mocks.loadDailyQuiz,
    checkDailyQuizAnswer: mocks.checkDailyQuizAnswer,
    recordDailyQuizAttempt: mocks.recordDailyQuizAttempt,
  };
});

import { POST as adminRevalidatePost } from '@/app/api/admin/revalidate/route';
import { GET as attemptByIdGet } from '@/app/api/attempts/[id]/route';
import { POST as attemptsGradePost } from '@/app/api/attempts/grade/route';
import { POST as attemptsSubmitPost } from '@/app/api/attempts/submit/route';
import { POST as attemptsSyncPost } from '@/app/api/attempts/sync/route';
import { DELETE as bookmarksDelete, POST as bookmarksPost } from '@/app/api/bookmarks/route';
import { POST as dailyQuizCheckPost } from '@/app/api/daily-quiz/check/route';
import { POST as dailyQuizRecordPost } from '@/app/api/daily-quiz/record/route';
import { GET as dailyQuizGet } from '@/app/api/daily-quiz/route';
import { GET as dashboardSummaryGet } from '@/app/api/dashboard/summary/route';
import { GET as mockPaperGet } from '@/app/api/mocks/[slug]/paper/route';
import { DELETE as deleteAccount, PATCH as profilePatch } from '@/app/api/profile/route';
import { POST as typingScorePost } from '@/app/api/typing/score/route';

const Q_UUID = '11111111-1111-4111-8111-111111111111';
const ATTEMPT_UUID = '22222222-2222-4222-8222-222222222222';
const CLIENT_ATTEMPT_UUID = '33333333-3333-4333-8333-333333333333';

function unauthResponse() {
  return Response.json(
    { ok: false, error: { code: 'UNAUTHORIZED', message: 'Sign in to access this resource.' } },
    { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
  );
}

describe('Step 6 API route handlers', () => {
  const originalAdminSecret = process.env.ADMIN_IMPORT_SECRET;

  beforeEach(() => {
    for (const fn of Object.values(mocks)) fn.mockReset();
    mocks.requireUser.mockResolvedValue({ ok: true, user: { id: 'user-1' } });
  });

  afterEach(() => {
    if (originalAdminSecret === undefined) delete process.env.ADMIN_IMPORT_SECRET;
    else process.env.ADMIN_IMPORT_SECRET = originalAdminSecret;
  });

  describe('GET /api/mocks/[slug]/paper', () => {
    const samplePaper = {
      test: {
        slug: 'ssc-gd-full-practice-set-1',
        setSlug: 'full-practice-set-1',
        examSlug: 'ssc-gd',
        examNameEn: 'SSC GD',
        examNameHi: 'एसएससी जीडी',
        titleEn: 'SSC GD Set 1',
        titleHi: 'एसएससी जीडी सेट 1',
        kind: 'full' as const,
        durationSec: 3600,
        totalQuestions: 1,
        totalMarks: 2,
        marksCorrect: 2,
        marksWrong: 0.25,
        cutoff: { UR: 120 },
        youtubeUrl: null,
        sourceLabel: null,
        startsAt: null,
      },
      sections: [],
      questions: [
        {
          id: Q_UUID,
          externalId: 'q1',
          sectionCode: 'A',
          textEn: 'Sample?',
          textHi: null,
          optionsEn: ['A', 'B', 'C', 'D'],
          optionsHi: null,
          passageEn: null,
          passageHi: null,
          imageUrl: null,
          partDVariant: null,
        },
      ],
    };

    it('returns 404 with no-store for invalid or unpublished slugs', async () => {
      const badSlug = await mockPaperGet(new Request('http://localhost/api/mocks/BAD!/paper/'), {
        params: Promise.resolve({ slug: 'BAD!' }),
      });
      expect(badSlug.status).toBe(404);
      expect(badSlug.headers.get('cache-control')).toBe('no-store');
      expect(mocks.getCachedPaperBySlug).not.toHaveBeenCalled();

      mocks.getCachedPaperBySlug.mockResolvedValue(null);
      const missing = await mockPaperGet(
        new Request('http://localhost/api/mocks/ssc-gd-draft/paper/'),
        { params: Promise.resolve({ slug: 'ssc-gd-draft' }) },
      );
      expect(missing.status).toBe(404);
      expect(missing.headers.get('cache-control')).toBe('no-store');
    });

    it('serves a published KV paper without requesting the database', async () => {
      mocks.readPublicPaperRaw.mockResolvedValueOnce(JSON.stringify(samplePaper));
      const response = await mockPaperGet(
        new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/'),
        { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
      );
      expect(response.status).toBe(200);
      expect(response.headers.get('x-paper-source')).toBe('kv');
      expect(await response.json()).toEqual({ ok: true, data: samplePaper });
      expect(mocks.getCachedPaperBySlug).not.toHaveBeenCalled();
    });

    it('raw KV path ETag matches the object-path ETag and answers 304', async () => {
      const raw = JSON.stringify(samplePaper);
      mocks.readPublicPaperRaw.mockResolvedValue(raw);
      const first = await mockPaperGet(
        new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/'),
        { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
      );
      expect(first.status).toBe(200);
      expect(first.headers.get('x-paper-source')).toBe('kv');

      const notModified = await mockPaperGet(
        new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/', {
          headers: { 'if-none-match': first.headers.get('etag') ?? '' },
        }),
        { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
      );
      expect(notModified.status).toBe(304);
      expect(mocks.getCachedPaperBySlug).not.toHaveBeenCalled();
    });

    it('returns a retryable JSON response when the paper store is unavailable', async () => {
      mocks.getCachedPaperBySlug.mockRejectedValueOnce(new Error('database timeout'));
      const response = await mockPaperGet(
        new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/'),
        { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
      );
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('2');
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.json()).toMatchObject({
        ok: false,
        error: { code: 'PAPER_TEMPORARILY_UNAVAILABLE' },
      });
    });

    it('returns cached paper with ETag and responds 304 when If-None-Match matches', async () => {
      mocks.getCachedPaperBySlug.mockResolvedValue(samplePaper);

      const first = await mockPaperGet(
        new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/'),
        { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
      );
      expect(first.status).toBe(200);
      const etag = first.headers.get('etag');
      expect(etag).toBeTruthy();
      expect(first.headers.get('cache-control')).toBe(
        'public, s-maxage=3600, stale-while-revalidate=86400',
      );
      expect(await first.json()).toEqual({ ok: true, data: samplePaper });

      const notModified = await mockPaperGet(
        new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/', {
          headers: { 'if-none-match': `"other", W/${etag}` },
        }),
        { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
      );
      expect(notModified.status).toBe(304);
      expect(notModified.headers.get('etag')).toBe(etag);
      expect(await notModified.text()).toBe('');
    });
  });

  describe('attempt routes (/grade, /submit, /sync, /[id])', () => {
    const validAttemptBody = {
      testSlug: 'ssc-gd-full-practice-set-1',
      lang: 'en',
      partD: 'hindi',
      responses: { [Q_UUID]: { sel: 1, t: 12, m: false } },
      timeTakenSec: 120,
      clientAttemptUid: CLIENT_ATTEMPT_UUID,
    };

    it('grades guest attempts with no-store and validates malformed JSON', async () => {
      const badJson = await attemptsGradePost(
        new Request('http://localhost/api/attempts/grade/', { method: 'POST', body: '{' }),
      );
      expect(badJson.status).toBe(400);
      expect(badJson.headers.get('cache-control')).toBe('no-store');

      mocks.gradeGuestAttempt.mockResolvedValue({
        ok: true,
        data: { testSlug: validAttemptBody.testSlug, score: 2 },
      });
      const okRes = await attemptsGradePost(
        new Request('http://localhost/api/attempts/grade/', {
          method: 'POST',
          body: JSON.stringify(validAttemptBody),
        }),
      );
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get('cache-control')).toBe('no-store');
      expect(mocks.gradeGuestAttempt).toHaveBeenCalledTimes(1);
    });

    it('protects /submit, /sync, and /[id] when unauthenticated and validates UUIDs', async () => {
      mocks.requireUser.mockResolvedValue({ ok: false, response: unauthResponse() });

      expect(
        (
          await attemptsSubmitPost(
            new Request('http://localhost/api/attempts/submit/', {
              method: 'POST',
              body: JSON.stringify(validAttemptBody),
            }),
          )
        ).status,
      ).toBe(401);

      expect(
        (
          await attemptsSyncPost(
            new Request('http://localhost/api/attempts/sync/', {
              method: 'POST',
              body: JSON.stringify({
                ...validAttemptBody,
                submittedAt: '2026-12-11T18:00:00.000Z',
              }),
            }),
          )
        ).status,
      ).toBe(401);

      expect(
        (
          await attemptByIdGet(new Request(`http://localhost/api/attempts/${ATTEMPT_UUID}/`), {
            params: Promise.resolve({ id: ATTEMPT_UUID }),
          })
        ).status,
      ).toBe(401);

      mocks.requireUser.mockResolvedValue({ ok: true, user: { id: 'user-1' } });
      const badUuid = await attemptByIdGet(new Request('http://localhost/api/attempts/not-uuid/'), {
        params: Promise.resolve({ id: 'not-uuid' }),
      });
      expect(badUuid.status).toBe(400);
      expect(badUuid.headers.get('cache-control')).toBe('private, no-store');

      mocks.submitUserAttempt.mockResolvedValue({
        ok: true,
        data: { attemptId: ATTEMPT_UUID, attemptNo: 1 },
      });
      const submitOk = await attemptsSubmitPost(
        new Request('http://localhost/api/attempts/submit/', {
          method: 'POST',
          body: JSON.stringify(validAttemptBody),
        }),
      );
      expect(submitOk.status).toBe(200);
      expect(submitOk.headers.get('cache-control')).toBe('private, no-store');

      const badSyncDate = await attemptsSyncPost(
        new Request('http://localhost/api/attempts/sync/', {
          method: 'POST',
          body: JSON.stringify({ ...validAttemptBody, submittedAt: '2026-12-11T18:00:00' }),
        }),
      );
      expect(badSyncDate.status).toBe(400);

      mocks.syncUserAttempt.mockResolvedValue({
        ok: true,
        data: { synced: false, attemptId: ATTEMPT_UUID },
      });
      const syncOk = await attemptsSyncPost(
        new Request('http://localhost/api/attempts/sync/', {
          method: 'POST',
          body: JSON.stringify({
            ...validAttemptBody,
            submittedAt: '2026-12-11T18:00:00+05:30',
          }),
        }),
      );
      expect(syncOk.status).toBe(200);
      expect(await syncOk.json()).toEqual({
        ok: true,
        data: { synced: false, attemptId: ATTEMPT_UUID },
      });
    });
  });

  describe('dashboard, bookmarks, profile, typing, daily-quiz, and revalidate routes', () => {
    it('serves dashboard summary for signed-in users and rejects guests', async () => {
      mocks.requireUser.mockResolvedValueOnce({ ok: false, response: unauthResponse() });
      expect((await dashboardSummaryGet()).status).toBe(401);

      mocks.getDashboardSummary.mockResolvedValue({
        recentAttempts: [],
        bestScores: [],
        chapterStats: [],
      });
      const okRes = await dashboardSummaryGet();
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get('cache-control')).toBe('private, no-store');
    });

    it('validates bookmarks POST/DELETE via query or body', async () => {
      const longNote = await bookmarksPost(
        new Request('http://localhost/api/bookmarks/', {
          method: 'POST',
          body: JSON.stringify({ questionId: Q_UUID, note: 'x'.repeat(501) }),
        }),
      );
      expect(longNote.status).toBe(400);

      mocks.upsertBookmark.mockResolvedValue({
        ok: false,
        status: 404,
        code: 'QUESTION_NOT_FOUND',
        message: 'Published question not found.',
      });
      const missingQ = await bookmarksPost(
        new Request('http://localhost/api/bookmarks/', {
          method: 'POST',
          body: JSON.stringify({ questionId: Q_UUID, note: 'Revise formula' }),
        }),
      );
      expect(missingQ.status).toBe(404);

      const badDeleteQuery = await bookmarksDelete(
        new Request('http://localhost/api/bookmarks/?questionId=bad'),
      );
      expect(badDeleteQuery.status).toBe(400);

      mocks.deleteBookmark.mockResolvedValue({ deleted: true, questionId: Q_UUID });
      const deleteViaQuery = await bookmarksDelete(
        new Request(`http://localhost/api/bookmarks/?questionId=${Q_UUID}`),
      );
      expect(deleteViaQuery.status).toBe(200);
      expect(mocks.deleteBookmark).toHaveBeenCalledWith('user-1', Q_UUID);

      const deleteViaBody = await bookmarksDelete(
        new Request('http://localhost/api/bookmarks/', {
          method: 'DELETE',
          body: JSON.stringify({ questionId: Q_UUID }),
        }),
      );
      expect(deleteViaBody.status).toBe(200);
    });

    const remove = (body: object, origin = 'http://localhost') => deleteAccount(
      new Request('http://localhost/api/profile/', {
        method: 'DELETE', headers: { origin }, body: JSON.stringify(body),
      }),
    );

    it('rejects anonymous, cross-origin, unconfirmed and targeted account deletion', async () => {
      mocks.requireUser.mockResolvedValueOnce({ ok: false, response: unauthResponse() });
      expect((await remove({ confirm: true })).status).toBe(401);
      expect((await remove({ confirm: true }, 'https://foreign.example')).status).toBe(403);
      expect((await remove({ confirm: false })).ok).toBe(false);
      expect((await remove({ confirm: true, id: 'someone-else' })).ok).toBe(false);
      expect(mocks.deleteUser).not.toHaveBeenCalled();
    });

    it('only deletes the verified account and signs out after success', async () => {
      const signOut = vi.fn();
      mocks.requireUser.mockResolvedValue({ ok: true, user: { id: 'self' }, supabase: { auth: { signOut } } });
      mocks.deleteUser.mockResolvedValueOnce({ error: {} }).mockResolvedValueOnce({ error: null });
      expect((await remove({ confirm: true })).status).toBe(502);
      expect(signOut).not.toHaveBeenCalled();
      expect((await remove({ confirm: true })).status).toBe(200);
      expect(mocks.requireUser).toHaveBeenCalledWith({ live: true });
      expect(mocks.deleteUser).toHaveBeenCalledWith('self');
      expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    });

    it('requires at least one allow-listed field on PATCH /api/profile and updates cleanly', async () => {
      const emptyRes = await profilePatch(
        new Request('http://localhost/api/profile/', { method: 'PATCH', body: '{}' }),
      );
      expect(emptyRes.status).toBe(400);

      mocks.updateProfileFields.mockResolvedValue({
        ok: true,
        data: { id: 'user-1', displayName: 'Asha', preferredLang: 'hi' },
      });
      const validRes = await profilePatch(
        new Request('http://localhost/api/profile/', {
          method: 'PATCH',
          body: JSON.stringify({ display_name: 'Asha', preferred_lang: 'hi' }),
        }),
      );
      expect(validRes.status).toBe(200);
      expect(validRes.headers.get('cache-control')).toBe('private, no-store');
    });

    it('records valid typing scores and handles daily-quiz endpoints', async () => {
      mocks.recordTypingScore.mockResolvedValue({
        ok: true,
        data: { id: 'ts-1', wpm: 42.5, accuracy: 97, durationSec: 30 },
      });
      const typingOk = await typingScorePost(
        new Request('http://localhost/api/typing/score/', {
          method: 'POST',
          body: JSON.stringify({passageId:'00000000-0000-4000-8000-000000000001',text:'practice',elapsedMs:30000}),
        }),
      );
      expect(typingOk.status).toBe(200);

      mocks.loadDailyQuiz.mockResolvedValueOnce(null);
      const missingQuiz = await dailyQuizGet();
      expect(missingQuiz.status).toBe(404);
      expect(missingQuiz.headers.get('cache-control')).toBe('no-store');

      mocks.loadDailyQuiz.mockResolvedValueOnce({ quizDate: '2026-12-11', questions: [] });
      const okQuiz = await dailyQuizGet();
      expect(okQuiz.status).toBe(200);
      expect(okQuiz.headers.get('cache-control')).toMatch(/^public, s-maxage=\d+, stale-while-revalidate=60$/);
      expect(okQuiz.headers.get('server-timing')).toMatch(/^quiz;dur=\d+\.\d;desc="Database"$/);

      const badChoice = await dailyQuizCheckPost(
        new Request('http://localhost/api/daily-quiz/check/', {
          method: 'POST',
          body: JSON.stringify({ questionId: Q_UUID, selected: 4 }),
        }),
      );
      expect(badChoice.status).toBe(400);

      mocks.recordDailyQuizAttempt.mockResolvedValue({
        ok: true,
        data: { quizDate: '2026-12-11', score: 4, alreadyRecorded: false },
      });
      const recordOk = await dailyQuizRecordPost(
        new Request('http://localhost/api/daily-quiz/record/', {
          method: 'POST',
          body: JSON.stringify({ answers: { [Q_UUID]: 1 } }),
        }),
      );
      expect(recordOk.status).toBe(200);
      expect(recordOk.headers.get('cache-control')).toBe('private, no-store');
    });

    it('authenticates and validates /api/admin/revalidate', async () => {
      delete process.env.ADMIN_IMPORT_SECRET;
      const unavailable = await adminRevalidatePost(
        new Request('http://localhost/api/admin/revalidate/', { method: 'POST', body: '{}' }),
      );
      expect(unavailable.status).toBe(503);

      process.env.ADMIN_IMPORT_SECRET = 'super-secret-value';
      const badAuth = await adminRevalidatePost(
        new Request('http://localhost/api/admin/revalidate/', {
          method: 'POST',
          headers: { 'x-admin-secret': 'wrong' },
          body: '{}',
        }),
      );
      expect(badAuth.status).toBe(401);

      const badTags = await adminRevalidatePost(
        new Request('http://localhost/api/admin/revalidate/', {
          method: 'POST',
          headers: { 'x-admin-secret': 'super-secret-value' },
          body: JSON.stringify({ tags: [] }),
        }),
      );
      expect(badTags.status).toBe(400);

      const catalogOnly = await adminRevalidatePost(
        new Request('http://localhost/api/admin/revalidate/', {
          method: 'POST',
          headers: { 'x-admin-secret': 'super-secret-value' },
          body: JSON.stringify({ tags: ['catalog'] }),
        }),
      );
      expect(catalogOnly.status).toBe(200);
      expect(mocks.invalidateCatalogKvCaches).toHaveBeenCalledExactlyOnceWith(expect.any(Array));
      expect(mocks.revalidateTag).toHaveBeenCalledExactlyOnceWith('catalog');

      const okRevalidate = await adminRevalidatePost(
        new Request('http://localhost/api/admin/revalidate/', {
          method: 'POST',
          headers: { 'x-admin-secret': 'super-secret-value' },
          body: JSON.stringify({ tags: ['mock:ssc-gd-full-practice-set-1'] }),
        }),
      );
      expect(okRevalidate.status).toBe(200);
      expect(mocks.refreshPublicPaper).toHaveBeenCalledExactlyOnceWith('ssc-gd-full-practice-set-1');
      expect(mocks.invalidateCatalogKvCaches).toHaveBeenCalledTimes(1);
      expect(mocks.revalidateTag).toHaveBeenCalledTimes(2);
      expect(mocks.revalidateTag).toHaveBeenCalledWith('mock:ssc-gd-full-practice-set-1');
    });
  });
});
