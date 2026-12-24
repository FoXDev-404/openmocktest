import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  getCloudflareContext: vi.fn(),
  withDb: vi.fn(),
  openPaper: vi.fn(),
  readPublicPaperRaw: vi.fn(),
  getCachedPaperBySlug: vi.fn(),
  gradeGuestAttempt: vi.fn(),
  submitReport: vi.fn(),
  attemptPaper: vi.fn(),
}));

vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: mocks.getCloudflareContext,
}));

vi.mock('@/server/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/http')>();
  return {
    ...actual,
    withDb: mocks.withDb,
  };
});

vi.mock('@/server/paper-versions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/paper-versions')>();
  return {
    ...actual,
    openPaper: mocks.openPaper,
    attemptPaper: mocks.attemptPaper,
  };
});

vi.mock('@/server/public-paper-cache', () => ({
  readPublicPaperRaw: mocks.readPublicPaperRaw,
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
  };
});

vi.mock('@/server/question-reports', () => ({
  submitReport: mocks.submitReport,
}));

import { POST as attemptsGradePost } from '@/app/api/attempts/grade/route';
import { GET as mockPaperGet, POST as mockPaperPost } from '@/app/api/mocks/[slug]/paper/route';
import { POST as questionReportsPost } from '@/app/api/question-reports/route';
import { reportTargetKey } from '@/lib/question-report';
import { pruneExpiredPaperStarts } from '@/server/paper-versions';
import {
  consumeGuestHistogramQuota,
  enforceRateLimit,
  hashClientKey,
  RATE_LIMIT_POLICIES,
  resetRateLimitStateForTests,
} from '@/server/rate-limit';

const Q_UUID = '11111111-1111-4111-8111-111111111111';
const TEST_UUID = '44444444-4444-4444-8444-444444444444';

function makeIpHeaders(ip: string, extra?: Record<string, string>) {
  return { 'cf-connecting-ip': ip, ...extra };
}

describe('edge rate limiting, Turnstile verification, and bounded guest writes', () => {
  const originalTurnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  const originalSalt = process.env.RATE_LIMIT_SALT;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    for (const fn of Object.values(mocks)) fn.mockReset();
    resetRateLimitStateForTests();
    mocks.getCloudflareContext.mockImplementation(() => {
      throw new Error('No Cloudflare context in local unit test');
    });
    mocks.withDb.mockImplementation(
      async (fn: (db: unknown) => Promise<unknown>, dbOverride?: unknown) => fn(dbOverride ?? {}),
    );
    delete process.env.TURNSTILE_SECRET_KEY;
    process.env.RATE_LIMIT_SALT = 'test-salt-value';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalTurnstileSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = originalTurnstileSecret;
    if (originalSalt === undefined) delete process.env.RATE_LIMIT_SALT;
    else process.env.RATE_LIMIT_SALT = originalSalt;
  });

  it('delegates to Cloudflare ratelimits binding with a hashed key (never raw IP)', async () => {
    const limitMock = vi.fn().mockResolvedValue({ success: false });
    mocks.getCloudflareContext.mockReturnValue({
      env: { PAPER_START_LIMITER: { limit: limitMock } },
    });

    const rawIp = '203.0.113.42';
    const res = await enforceRateLimit(
      new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/', {
        method: 'POST',
        headers: makeIpHeaders(rawIp),
      }),
      RATE_LIMIT_POLICIES.paperStart,
    );

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.response.status).toBe(429);
    expect(res.response.headers.get('cache-control')).toBe('no-store');
    expect(res.response.headers.get('retry-after')).toBe('60');
    expect(await res.response.json()).toMatchObject({
      ok: false,
      error: { code: 'RATE_LIMITED' },
    });

    expect(limitMock).toHaveBeenCalledTimes(1);
    const passedKey = limitMock.mock.calls[0]?.[0]?.key as string;
    expect(passedKey).toContain(hashClientKey(rawIp));
    expect(passedKey).not.toContain(rawIp);
  });

  it('returns HTTP 429 on POST /api/mocks/[slug]/paper burst without calling withDb or openPaper, leaving GET caching untouched', async () => {
    mocks.openPaper.mockResolvedValue({
      clientAttemptUid: crypto.randomUUID(),
      paper: { test: { slug: 'ssc-gd-full-practice-set-1' }, sections: [], questions: [] },
    });

    const ip = '198.51.100.10';
    for (let i = 0; i < RATE_LIMIT_POLICIES.paperStart.limit; i++) {
      const response = await mockPaperPost(
        new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/', {
          method: 'POST',
          headers: makeIpHeaders(ip, { 'content-type': 'application/json' }),
          body: '{}',
        }),
        { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
      );
      expect(response.status).toBe(200);
    }

    expect(mocks.withDb).toHaveBeenCalledTimes(RATE_LIMIT_POLICIES.paperStart.limit);
    expect(mocks.openPaper).toHaveBeenCalledTimes(RATE_LIMIT_POLICIES.paperStart.limit);

    const blocked = await mockPaperPost(
      new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/', {
        method: 'POST',
        headers: makeIpHeaders(ip, { 'content-type': 'application/json' }),
        body: '{}',
      }),
      { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
    );

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('cache-control')).toBe('no-store');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect(await blocked.json()).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED' } });
    // Blocked request must not open a DB connection or call openPaper.
    expect(mocks.withDb).toHaveBeenCalledTimes(RATE_LIMIT_POLICIES.paperStart.limit);
    expect(mocks.openPaper).toHaveBeenCalledTimes(RATE_LIMIT_POLICIES.paperStart.limit);

    // GET caching behavior remains completely unchanged for the same IP.
    mocks.readPublicPaperRaw.mockResolvedValueOnce(
      JSON.stringify({ test: { slug: 'ssc-gd-full-practice-set-1' }, sections: [], questions: [] }),
    );
    const getRes = await mockPaperGet(
      new Request('http://localhost/api/mocks/ssc-gd-full-practice-set-1/paper/', {
        headers: makeIpHeaders(ip),
      }),
      { params: Promise.resolve({ slug: 'ssc-gd-full-practice-set-1' }) },
    );
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('cache-control')).toBe(
      'public, s-maxage=3600, stale-while-revalidate=86400',
    );
  });

  it('rate-limits POST /api/attempts/grade bursts and bounds guest score_histogram mutations per IP per test per day', async () => {
    mocks.gradeGuestAttempt.mockResolvedValue({
      ok: true,
      data: { testSlug: 'ssc-gd-full-practice-set-1', score: 2, percentile: 50 },
    });

    const ip = '198.51.100.20';
    for (let i = 0; i < RATE_LIMIT_POLICIES.guestGrade.limit; i++) {
      const res = await attemptsGradePost(
        new Request('http://localhost/api/attempts/grade/', {
          method: 'POST',
          headers: makeIpHeaders(ip, { 'content-type': 'application/json' }),
          body: JSON.stringify({
            testSlug: 'ssc-gd-full-practice-set-1',
            lang: 'en',
            partD: 'hindi',
            responses: { [Q_UUID]: { sel: 1, t: 10, m: false } },
            timeTakenSec: 60,
            clientAttemptUid: crypto.randomUUID(),
          }),
        }),
      );
      expect(res.status).toBe(200);
    }

    // First call allowed histogram bump; all subsequent replays with fresh UIDs from the same IP did not.
    const calls = mocks.gradeGuestAttempt.mock.calls;
    expect(calls).toHaveLength(RATE_LIMIT_POLICIES.guestGrade.limit);
    expect(calls[0]?.[2]).toEqual({
      clientKeyHash: hashClientKey(ip),
      allowHistogramBump: true,
    });
    for (let i = 1; i < calls.length; i++) {
      expect(calls[i]?.[2]).toEqual({
        clientKeyHash: hashClientKey(ip),
        allowHistogramBump: false,
      });
    }

    // Next request exceeds burst threshold and returns 429 before calling gradeGuestAttempt.
    const blocked = await attemptsGradePost(
      new Request('http://localhost/api/attempts/grade/', {
        method: 'POST',
        headers: makeIpHeaders(ip, { 'content-type': 'application/json' }),
        body: JSON.stringify({
          testSlug: 'ssc-gd-full-practice-set-1',
          lang: 'en',
          partD: 'hindi',
          responses: { [Q_UUID]: { sel: 1, t: 10, m: false } },
          timeTakenSec: 60,
          clientAttemptUid: crypto.randomUUID(),
        }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('cache-control')).toBe('no-store');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect(await blocked.json()).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED' } });
    expect(mocks.gradeGuestAttempt).toHaveBeenCalledTimes(RATE_LIMIT_POLICIES.guestGrade.limit);

    // Different IP or different test still gets its own daily histogram quota.
    expect(consumeGuestHistogramQuota(hashClientKey('198.51.100.21'), 'ssc-gd-full-practice-set-1')).toBe(true);
    expect(consumeGuestHistogramQuota(hashClientKey(ip), 'ssc-gd-full-practice-set-2')).toBe(true);
  });

  it('skips public.bump_score_bucket in gradeGuestAttempt when allowHistogramBump is false', async () => {
    const actualAttempts = await vi.importActual<typeof import('@/server/attempts')>('@/server/attempts');
    mocks.attemptPaper.mockResolvedValue({
      testId: TEST_UUID,
      testSlug: 'ssc-gd-full-practice-set-1',
      versionId: crypto.randomUUID(),
      durationSec: 3600,
      marksCorrect: 2,
      marksWrong: 0.25,
      totalMarks: 2,
      cutoff: null,
      chapterLinks: null,
      chapters: [],
      summary: { test: {}, sections: [] },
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
          sourceExam: null,
          correctIndex: 1,
          explanationEn: null,
          explanationHi: null,
          chapterId: null,
          chapterSlug: null,
          chapterNameEn: null,
          chapterNameHi: null,
          links: null,
        },
      ],
    });

    const executedSql: string[] = [];
    const fakeDb = {
      execute: vi.fn(async (query: { queryChunks?: unknown[] }) => {
        executedSql.push(JSON.stringify(query));
        return [];
      }),
      select: vi.fn(() => ({
        from: () => ({
          where: async () => [{ bucket: 2, count: 5 }],
        }),
      })),
    };

    const payload = {
      testSlug: 'ssc-gd-full-practice-set-1',
      lang: 'en' as const,
      partD: null,
      responses: { [Q_UUID]: { sel: 1 as const, t: 10, m: false } },
      timeTakenSec: 10,
      clientAttemptUid: crypto.randomUUID(),
    };

    // Bounded call with allowHistogramBump: false must not invoke bump_score_bucket.
    const skipped = await actualAttempts.gradeGuestAttempt(
      payload,
      fakeDb as never,
      { clientKeyHash: hashClientKey('198.51.100.30'), allowHistogramBump: false },
    );
    expect(skipped.ok).toBe(true);
    expect(executedSql[0]).not.toContain('bump_score_bucket');
    expect(executedSql[0]).toContain('guest_grade_receipts');

    // Allowed call with clientKeyHash uses atomic guest_histogram_quotas before bump_score_bucket.
    const allowed = await actualAttempts.gradeGuestAttempt(
      { ...payload, clientAttemptUid: crypto.randomUUID() },
      fakeDb as never,
      { clientKeyHash: hashClientKey('198.51.100.30'), allowHistogramBump: true },
    );
    expect(allowed.ok).toBe(true);
    expect(executedSql[1]).toContain('guest_histogram_quotas');
    expect(executedSql[1]).toContain('bump_score_bucket');
  });

  it('throttles POST /api/question-reports per IP + target question even when details changes by one character', async () => {
    mocks.submitReport.mockResolvedValue(undefined);
    const ip = '198.51.100.40';
    const baseReport = {
      exam: 'ssc-gd',
      paper: 'ssc-gd-2026-02-04-shift-1-en',
      questionNo: '14',
      lang: 'en',
      issueType: 'Incorrect Answer Key',
    };

    // target key must ignore details edits.
    expect(reportTargetKey(baseReport)).toBe(reportTargetKey({ ...baseReport }));

    for (let i = 0; i < RATE_LIMIT_POLICIES.questionReportTarget.limit; i++) {
      const res = await questionReportsPost(
        new Request('http://localhost/api/question-reports/', {
          method: 'POST',
          headers: makeIpHeaders(ip, { 'content-type': 'application/json' }),
          body: JSON.stringify({ ...baseReport, details: `Typo detail variant ${i}` }),
        }),
      );
      expect(res.status).toBe(202);
    }

    // 3rd request for the same question with a 1-char edit in details must be rejected with 429.
    const blocked = await questionReportsPost(
      new Request('http://localhost/api/question-reports/', {
        method: 'POST',
        headers: makeIpHeaders(ip, { 'content-type': 'application/json' }),
        body: JSON.stringify({ ...baseReport, details: 'Typo detail variant 2!' }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('cache-control')).toBe('no-store');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect(await blocked.json()).toMatchObject({ ok: false, error: { code: 'RATE_LIMITED' } });
    expect(mocks.submitReport).toHaveBeenCalledTimes(RATE_LIMIT_POLICIES.questionReportTarget.limit);
  });

  it('enforces per-IP burst limit on POST /api/question-reports across distinct questions', async () => {
    mocks.submitReport.mockResolvedValue(undefined);
    const ip = '198.51.100.50';

    for (let i = 1; i <= RATE_LIMIT_POLICIES.questionReport.limit; i++) {
      const res = await questionReportsPost(
        new Request('http://localhost/api/question-reports/', {
          method: 'POST',
          headers: makeIpHeaders(ip, { 'content-type': 'application/json' }),
          body: JSON.stringify({
            exam: 'ssc-gd',
            paper: 'ssc-gd-2026-02-04-shift-1-en',
            questionNo: String(i),
            lang: 'en',
            issueType: 'Incorrect Question',
            details: `Issue on Q${i}`,
          }),
        }),
      );
      expect(res.status).toBe(202);
    }

    const blocked = await questionReportsPost(
      new Request('http://localhost/api/question-reports/', {
        method: 'POST',
        headers: makeIpHeaders(ip, { 'content-type': 'application/json' }),
        body: JSON.stringify({
          exam: 'ssc-gd',
          paper: 'ssc-gd-2026-02-04-shift-1-en',
          questionNo: '99',
          lang: 'en',
          issueType: 'Incorrect Question',
          details: 'Burst overflow',
        }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('cache-control')).toBe('no-store');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect(mocks.submitReport).toHaveBeenCalledTimes(RATE_LIMIT_POLICIES.questionReport.limit);
  });

  it('verifies Cloudflare Turnstile tokens on POST /api/question-reports when configured', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'turnstile-secret-test';
    mocks.submitReport.mockResolvedValue(undefined);

    const payload = {
      exam: 'ssc-gd',
      paper: 'ssc-gd-2026-02-04-shift-1-en',
      questionNo: '5',
      lang: 'en',
      issueType: 'Incorrect Answer Key',
      details: 'Option B should be correct',
    };

    // 1. Missing token -> 403 TURNSTILE_REQUIRED, submitReport never called.
    const missing = await questionReportsPost(
      new Request('http://localhost/api/question-reports/', {
        method: 'POST',
        headers: makeIpHeaders('198.51.100.60', { 'content-type': 'application/json' }),
        body: JSON.stringify(payload),
      }),
    );
    expect(missing.status).toBe(403);
    expect(await missing.json()).toMatchObject({
      ok: false,
      error: { code: 'TURNSTILE_REQUIRED' },
    });
    expect(mocks.submitReport).not.toHaveBeenCalled();

    // 2. Rejected token -> 403 TURNSTILE_FAILED, submitReport never called.
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      Response.json({ success: false, 'error-codes': ['invalid-input-response'] }),
    ) as typeof fetch;

    const rejected = await questionReportsPost(
      new Request('http://localhost/api/question-reports/', {
        method: 'POST',
        headers: makeIpHeaders('198.51.100.61', { 'content-type': 'application/json' }),
        body: JSON.stringify({ ...payload, turnstileToken: 'bad-token' }),
      }),
    );
    expect(rejected.status).toBe(403);
    expect(await rejected.json()).toMatchObject({
      ok: false,
      error: { code: 'TURNSTILE_FAILED' },
    });
    expect(mocks.submitReport).not.toHaveBeenCalled();

    // 3. Valid token -> 202 and turnstileToken is stripped before submitReport.
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      Response.json({ success: true }),
    ) as typeof fetch;

    const accepted = await questionReportsPost(
      new Request('http://localhost/api/question-reports/', {
        method: 'POST',
        headers: makeIpHeaders('198.51.100.62', { 'content-type': 'application/json' }),
        body: JSON.stringify({ ...payload, turnstileToken: 'valid-token-123' }),
      }),
    );
    expect(accepted.status).toBe(202);
    expect(mocks.submitReport).toHaveBeenCalledTimes(1);
    expect(mocks.submitReport.mock.calls[0]?.[0]).not.toHaveProperty('turnstileToken');
  });

  it('prunes expired paper_starts with a bounded batch and defines retention safeguards in migration 0014', async () => {
    const execute = vi.fn().mockResolvedValue([{ pruned: 4 }]);
    const pruned = await pruneExpiredPaperStarts({ execute }, 16);
    expect(pruned).toBe(4);
    expect(execute).toHaveBeenCalledTimes(1);

    const migrationPath = resolve(
      process.cwd(),
      'src/db/migrations/0014_paper_starts_retention_and_guest_quota.sql',
    );
    const migrationSql = readFileSync(migrationPath, 'utf8');
    expect(migrationSql).toContain('CREATE TABLE public.guest_histogram_quotas');
    expect(migrationSql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(migrationSql).toContain('REVOKE ALL ON public.guest_histogram_quotas FROM PUBLIC, anon, authenticated');
    expect(migrationSql).toContain('CREATE FUNCTION public.guard_paper_start_mutation()');
    expect(migrationSql).toContain("IF TG_OP = 'UPDATE'");
    expect(migrationSql).toContain("OLD.started_at >= now() - interval '7 days'");
    expect(migrationSql).toContain('public.test_attempts');
    expect(migrationSql).toContain('CREATE FUNCTION public.prune_expired_paper_starts(');
    expect(migrationSql).toContain('FOR UPDATE SKIP LOCKED');

    const wranglerConfig = readFileSync(resolve(process.cwd(), 'wrangler.jsonc'), 'utf8');
    expect(wranglerConfig).toContain('"ratelimits"');
    expect(wranglerConfig).toContain('"PAPER_START_LIMITER"');
    expect(wranglerConfig).toContain('"GUEST_GRADE_LIMITER"');
    expect(wranglerConfig).toContain('"QUESTION_REPORT_LIMITER"');
    expect(wranglerConfig).toContain('"QUESTION_REPORT_TARGET_LIMITER"');
  });
});
