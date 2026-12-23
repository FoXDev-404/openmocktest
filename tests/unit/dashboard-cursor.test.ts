import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AttemptsTable } from '@/components/dashboard/AttemptsTable';
import {
  buildHistoryPageHref,
  decodeAttemptCursor,
  encodeAttemptCursor,
  resolveHistoryCursor,
} from '@/lib/dashboard-cursor';
import type { ClientAttempt } from '@/server/dashboard-pages';

const sampleCursor = {
  submittedAt: '2026-03-17T18:30:00.123456+00:00',
  attemptNo: 3,
  id: '10000000-0000-4000-8000-000000000042',
};

describe('dashboard cursor helpers', () => {
  it('round-trips a valid keyset cursor', () => {
    const encoded = encodeAttemptCursor(sampleCursor);
    expect(decodeAttemptCursor(encoded)).toEqual(sampleCursor);
  });

  it('rejects malformed, invalid, or oversized cursors', () => {
    expect(decodeAttemptCursor(undefined)).toBeNull();
    expect(decodeAttemptCursor('')).toBeNull();
    expect(decodeAttemptCursor('not-valid-base64-json')).toBeNull();
    expect(decodeAttemptCursor('a'.repeat(300))).toBeNull();
    const badUuid = Buffer.from(
      JSON.stringify({ s: sampleCursor.submittedAt, a: 1, i: 'not-a-uuid' }),
      'utf8',
    ).toString('base64url');
    expect(decodeAttemptCursor(badUuid)).toBeNull();
    const badDate = Buffer.from(
      JSON.stringify({ s: '2026-03-17', a: 1, i: sampleCursor.id }),
      'utf8',
    ).toString('base64url');
    expect(decodeAttemptCursor(badDate)).toBeNull();
  });

  it('resolves after and before query params with fallback on invalid values', () => {
    const encoded = encodeAttemptCursor(sampleCursor);
    expect(resolveHistoryCursor({ after: encoded })).toEqual({
      direction: 'after',
      cursor: sampleCursor,
    });
    expect(resolveHistoryCursor({ before: [encoded, 'ignored'] })).toEqual({
      direction: 'before',
      cursor: sampleCursor,
    });
    expect(resolveHistoryCursor({ after: 'invalid', before: encoded })).toEqual({
      direction: 'before',
      cursor: sampleCursor,
    });
    expect(resolveHistoryCursor({ after: 'invalid' })).toBeNull();
  });

  it('builds pagination hrefs preserving existing query parameters', () => {
    const encoded = encodeAttemptCursor(sampleCursor);
    expect(buildHistoryPageHref('/dashboard/tests/', 'after', sampleCursor)).toBe(
      `/dashboard/tests/?after=${encoded}`,
    );
    expect(
      buildHistoryPageHref('/dashboard/progress/?tab=test-history', 'before', sampleCursor),
    ).toBe(`/dashboard/progress/?tab=test-history&before=${encoded}`);
  });
});

describe('AttemptsTable pagination UI', () => {
  const sampleAttempt: ClientAttempt = {
    id: sampleCursor.id,
    test_id: '20000000-0000-4000-8000-000000000001',
    score: 80,
    accuracy: 80,
    correct: 64,
    wrong: 8,
    unattempted: 8,
    submitted_at: sampleCursor.submittedAt,
    delta: 5.5,
    resultHref: `/dashboard/reports/${sampleCursor.id}/`,
    retakeHref: '/rrb-ntpc-graduate/mock-test/sample/',
    mock_tests: {
      slug: 'sample',
      title_en: 'Practice test',
      title_hi: 'अभ्यास परीक्षा',
      total_marks: 100,
      exam_id: '30000000-0000-4000-8000-000000000001',
      kind: 'full',
    },
  };

  it('renders Previous and Next pagination controls when links are present', () => {
    const html = renderToStaticMarkup(
      createElement(AttemptsTable, {
        attempts: [sampleAttempt],
        lang: 'en',
        title: null,
        pagination: {
          prevHref: null,
          nextHref: '/dashboard/tests/?after=abc',
        },
      }),
    );
    expect(html).toContain('aria-label="Test History"');
    expect(html).toContain('Previous page');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('href="/dashboard/tests?after=abc"');
    expect(html).toContain('Next page');
  });

  it('omits pagination nav when pagination has no links or is omitted', () => {
    const html = renderToStaticMarkup(
      createElement(AttemptsTable, {
        attempts: [sampleAttempt],
        lang: 'en',
        title: null,
        pagination: { prevHref: null, nextHref: null },
      }),
    );
    expect(html).not.toContain('Previous page');
    expect(html).not.toContain('Next page');
  });
});
