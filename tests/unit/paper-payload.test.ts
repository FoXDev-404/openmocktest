import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('server-only', () => ({}));

const { requireUserMock, updateProfileFieldsMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  updateProfileFieldsMock: vi.fn(),
}));

vi.mock('@/server/auth', () => ({
  requireUser: requireUserMock,
}));

vi.mock('@/server/user-data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/user-data')>();
  return {
    ...actual,
    updateProfileFields: updateProfileFieldsMock,
  };
});

import { PATCH as patchProfile } from '@/app/api/profile/route';
import { QuestionSource } from '@/components/QuestionSource';
import { gradeAndBuild } from '@/server/attempts';
import { buildDailyQuizPayload, istDateString, secondsUntilMidnightIst } from '@/server/daily-quiz';
import { MAX_BODY_BYTES, readJsonBody } from '@/server/http';
import { buildPaperPayload, toPublicQuestion, type GradingPaper } from '@/server/papers';
import { typingScoreSchema } from '@/server/user-data';

function collectKeys(value: unknown, keys: Set<string> = new Set()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
  } else if (value !== null && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      keys.add(key);
      collectKeys(nested, keys);
    }
  }
  return keys;
}

const forbiddenKeys = [
  'correct_index',
  'correctIndex',
  'explanation',
  'explanation_en',
  'explanation_hi',
  'explanationEn',
  'explanationHi',
  'chapterId',
  'chapter_id',
  'chapterSlug',
  'chapter_slug',
  'sourceExam',
];

describe('public payload stripping', () => {
  it.each([
    ['RRB NTPC Undergraduate CBT-1; adapted for practice', 'adapted', 'Adapted for practice'],
    ['RRB NTPC Undergraduate CBT-1; reconstructed from source', 'reconstructed', 'Reconstructed from source'],
    ['OpenMockTest original practice question (not PYQ)', 'practice', 'Original practice question'],
  ] as const)('publishes a bounded provenance label for %s', (sourceExam, provenance, label) => {
    const publicQuestion = toPublicQuestion({
      id: 'question', externalId: 'external', sectionCode: 'A', textEn: 'Stem',
      textHi: null, optionsEn: ['A', 'B', 'C', 'D'], optionsHi: null,
      passageEn: null, passageHi: null, imageUrl: null, partDVariant: null, sourceExam,
    });
    expect(publicQuestion.provenance).toBe(provenance);
    expect(publicQuestion).not.toHaveProperty('sourceExam');
    expect(renderToStaticMarkup(createElement(QuestionSource, { lang: 'en', provenance }))).toContain(label);
  });

  it('never leaks answer keys, explanations, or internal chapter identifiers in PaperPayload', () => {
    const rawQuestionWithSecrets = {
      id: '11111111-1111-4111-8111-111111111111',
      externalId: 'ssc-gd-1',
      sectionCode: 'A',
      textEn: 'What is 2 + 2?',
      textHi: '2 + 2 कितना होता है?',
      optionsEn: ['3', '4', '5', '6'],
      optionsHi: ['3', '4', '5', '6'],
      passageEn: null,
      passageHi: null,
      imageUrl: null,
      partDVariant: null,
      // Extra fields simulating an accidental wide DB row:
      correct_index: 1,
      correctIndex: 1,
      explanation: '2 + 2 = 4',
      explanationEn: '2 + 2 = 4',
      explanationHi: '2 + 2 = 4',
      chapterId: '22222222-2222-4222-8222-222222222222',
      chapterSlug: 'arithmetic',
    };

    const payload = buildPaperPayload(
      {
        slug: 'ssc-gd-full-practice-set-1',
        setSlug: 'full-practice-set-1',
        examSlug: 'ssc-gd',
        language: null,
        examNameEn: 'SSC GD',
        examNameHi: 'एसएससी जीडी',
        titleEn: 'SSC GD Set 1',
        titleHi: 'एसएससी जीडी सेट 1',
        kind: 'full',
        durationSec: 3600,
        totalQuestions: 1,
        totalMarks: '2.00',
        marksCorrect: '2.00',
        marksWrong: '0.25',
        cutoffJson: { UR: 120 },
        youtubeUrl: null,
        sourceLabel: null,
        startsAt: null,
      },
      [
        {
          code: 'A',
          subjectKey: 'reasoning',
          nameEn: 'Part A',
          nameHi: 'भाग A',
          topicsEn: 'Analogy',
          topicsHi: 'सादृश्यता',
          questionCount: 1,
          sortOrder: 0,
        },
      ],
      [rawQuestionWithSecrets],
    );

    const serialized = JSON.stringify(payload);
    const keys = collectKeys(JSON.parse(serialized));
    for (const forbidden of forbiddenKeys) {
      expect(keys.has(forbidden)).toBe(false);
    }
    expect(serialized).not.toContain('correct_index');
    expect(serialized).not.toContain('explanation');
    expect(serialized).not.toContain('2 + 2 = 4');
  });

  it('preserves the language, display chapter and nullable fields of a Hindi shift paper', () => {
    const payload = buildPaperPayload(
      {
        slug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
        setSlug: 'graduate-2026-03-16-shift-1-hi',
        examSlug: 'rrb-ntpc',
        language: 'hi',
        examNameEn: 'RRB NTPC',
        examNameHi: 'RRB NTPC',
        titleEn: 'RRB NTPC Shift 1 Hindi',
        titleHi: 'आरआरबी एनटीपीसी शिफ्ट 1 हिंदी',
        kind: 'pyq_shift',
        durationSec: 5400,
        totalQuestions: 1,
        totalMarks: '100.00',
        marksCorrect: '1.00',
        marksWrong: '0.3333333333',
        cutoffJson: null,
        youtubeUrl: null,
        sourceLabel: null,
        startsAt: null,
      },
      [],
      [{
        id: '44444444-4444-4444-8444-444444444444',
        externalId: 'ntpc-hi-q1',
        sectionCode: 'A',
        textEn: null,
        textHi: 'अगली संख्या कौन सी है?',
        optionsEn: null,
        optionsHi: ['7', '8', '9', '10'],
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        topic: { nameEn: 'Number Series', nameHi: 'संख्या श्रृंखला' },
      }],
    );

    expect(payload.test.language).toBe('hi');
    expect(payload.test.marksWrong).toBe(0.3333333333);
    expect(payload.questions[0]?.textEn).toBeNull();
    expect(payload.questions[0]?.optionsEn).toBeNull();
    expect(payload.questions[0]?.topic?.nameHi).toBe('संख्या श्रृंखला');
  });

  it('never leaks correct_index or explanation in DailyQuizPayload', () => {
    const qId = '33333333-3333-4333-8333-333333333333';
    const rawRow = {
      id: qId,
      textEn: 'Capital of India?',
      textHi: 'भारत की राजधानी?',
      optionsEn: ['Mumbai', 'New Delhi', 'Kolkata', 'Chennai'],
      optionsHi: ['मुंबई', 'नई दिल्ली', 'कोलकाता', 'चेन्नई'],
      passageEn: null,
      passageHi: null,
      imageUrl: null,
      chapterNameEn: 'Polity',
      chapterNameHi: 'राजनीति',
      subjectKey: 'gk' as const,
      correct_index: 1,
      correctIndex: 1,
      explanation: 'New Delhi is the capital.',
      explanationEn: 'New Delhi is the capital.',
      explanationHi: 'नई दिल्ली राजधानी है।',
    };

    const payload = buildDailyQuizPayload('2026-12-11', [qId], [rawRow]);
    const serialized = JSON.stringify(payload);
    const keys = collectKeys(JSON.parse(serialized));
    expect(keys.has('correct_index')).toBe(false);
    expect(keys.has('correctIndex')).toBe(false);
    expect(keys.has('explanation')).toBe(false);
    expect(keys.has('explanationEn')).toBe(false);
    expect(keys.has('explanationHi')).toBe(false);
    expect(serialized).not.toContain('correct_index');
    expect(serialized).not.toContain('explanation');
    expect(serialized).not.toContain('New Delhi is the capital.');
  });
});

describe('gradeAndBuild', () => {
  const samplePaper: GradingPaper = {
    testId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    testSlug: 'ssc-gd-full-practice-set-1',
    durationSec: 600,
    marksCorrect: 2,
    marksWrong: 0.25,
    totalMarks: 4,
    cutoff: { UR: 3 },
    chapterLinks: { ch1: { yt_t: 120, drill_url: '/ssc-gd/mock-test/' } },
    chapters: [{ id: 'ch-1', slug: 'ch1', nameEn: 'Chapter 1', nameHi: 'अध्याय 1' }],
    questions: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        externalId: 'q1',
        sectionCode: 'A',
        textEn: 'Q1',
        textHi: null,
        optionsEn: ['A', 'B', 'C', 'D'],
        optionsHi: null,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        correctIndex: 0,
        explanationEn: 'Exp 1',
        explanationHi: null,
        chapterId: 'ch-1',
        chapterSlug: 'ch1',
        chapterNameEn: 'Chapter 1',
        chapterNameHi: 'अध्याय 1',
        links: null,
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        externalId: 'q2',
        sectionCode: 'D',
        textEn: 'Q2 Hindi',
        textHi: 'Q2 हिंदी',
        optionsEn: ['A', 'B', 'C', 'D'],
        optionsHi: ['क', 'ख', 'ग', 'घ'],
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: 'hindi',
        correctIndex: 1,
        explanationEn: null,
        explanationHi: 'व्याख्या',
        chapterId: 'ch-1',
        chapterSlug: 'ch1',
        chapterNameEn: 'Chapter 1',
        chapterNameHi: 'अध्याय 1',
        links: null,
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        externalId: 'q3',
        sectionCode: 'D',
        textEn: 'Q3 English',
        textHi: null,
        optionsEn: ['A', 'B', 'C', 'D'],
        optionsHi: null,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: 'english',
        correctIndex: 2,
        explanationEn: 'Exp English',
        explanationHi: null,
        chapterId: 'ch-1',
        chapterSlug: 'ch1',
        chapterNameEn: 'Chapter 1',
        chapterNameHi: 'अध्याय 1',
        links: null,
      },
    ],
  };

  it('caps elapsed time at the configured paper duration after a delayed submission', () => {
    const result = gradeAndBuild({
      paper: samplePaper, lang: 'en', partD: 'english', responses: {}, timeTakenSec: 7200, buckets: [],
    });
    expect(result).toMatchObject({
      ok: true, data: { clampedTimeTakenSec: 600, response: { timeTakenSec: 600 } },
    });
  });

  it('requires partD when the paper has Part D variants and filters questions accordingly', () => {
    const missing = gradeAndBuild({
      paper: samplePaper,
      lang: 'en',
      partD: null,
      responses: {},
      timeTakenSec: 60,
      buckets: [],
    });
    expect(missing.ok).toBe(false);

    const hindi = gradeAndBuild({
      paper: samplePaper,
      lang: 'hi',
      partD: 'hindi',
      responses: {
        '11111111-1111-4111-8111-111111111111': { sel: 0, t: 10, m: true },
        '22222222-2222-4222-8222-222222222222': { sel: 0, t: 15, m: false },
        '33333333-3333-4333-8333-333333333333': { sel: 2, t: 20, m: false },
      },
      timeTakenSec: 45,
      buckets: [],
    });
    expect(hindi.ok).toBe(true);
    if (!hindi.ok) throw new Error('Expected grading to succeed.');
    expect(hindi.data.response.score).toBe(1.75);
    expect(hindi.data.response.solutions.map((q) => q.markedForReview)).toEqual([true, false]);
    expect(hindi.data.response.solutions.map((q) => q.externalId)).toEqual(['q1', 'q2']);
    expect(Object.keys(hindi.data.normalizedResponses)).toEqual([
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    ]);
  });
});

describe('API validation and security guards', () => {
  it('rejects role updates on PATCH /api/profile without touching the database', async () => {
    requireUserMock.mockResolvedValue({ ok: true, user: { id: 'user-1' } });
    updateProfileFieldsMock.mockReset();

    const request = new Request('http://localhost/api/profile/', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ display_name: 'Aspirant', role: 'admin' }),
    });

    const response = await patchProfile(request);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION_ERROR' },
    });
    expect(updateProfileFieldsMock).not.toHaveBeenCalled();
  });

  it('rejects request bodies exceeding 64 KB', async () => {
    const oversized = JSON.stringify({ payload: 'a'.repeat(MAX_BODY_BYTES) });
    const request = new Request('http://localhost/api/attempts/grade/', {
      method: 'POST',
      body: oversized,
    });
    const parsed = await readJsonBody(request);
    expect(parsed).toMatchObject({ ok: false, status: 413, code: 'BODY_TOO_LARGE' });
  });

  it('enforces typing score bounds', () => {
    const attempt={passageId:'00000000-0000-4000-8000-000000000001', text:'practice', elapsedMs:30000}
    expect(typingScoreSchema.safeParse(attempt).success).toBe(true)
    for(const invalid of [{wpm:45},{accuracy:96},{text:'x'.repeat(2001)},{elapsedMs:30001},{elapsedMs:0},{passageId:'x'}]){
      expect(typingScoreSchema.safeParse({...attempt,...invalid}).success).toBe(false)
    }
    expect(typingScoreSchema.safeParse({ wpm: 45, accuracy: 96.5, duration_sec: 30 }).success).toBe(false);
    expect(typingScoreSchema.safeParse({ wpm: 251, accuracy: 96.5, duration_sec: 30 }).success).toBe(false);
    expect(typingScoreSchema.safeParse({ wpm: 45, accuracy: 101, duration_sec: 30 }).success).toBe(false);
    expect(typingScoreSchema.safeParse({ wpm: 45, accuracy: 96, duration_sec: 0 }).success).toBe(false);
  });

  it('computes IST quiz date and TTL until midnight IST', () => {
    // 2026-12-11T18:29:00Z == 2026-12-11T23:59:00+05:30
    const beforeMidnightIst = new Date('2026-12-11T18:29:00.000Z');
    expect(istDateString(beforeMidnightIst)).toBe('2026-12-11');
    expect(secondsUntilMidnightIst(beforeMidnightIst)).toBe(60);

    // 2026-12-11T18:30:00Z == 2026-12-12T00:00:00+05:30
    const afterMidnightIst = new Date('2026-12-11T18:30:00.000Z');
    expect(istDateString(afterMidnightIst)).toBe('2026-12-12');
    expect(secondsUntilMidnightIst(afterMidnightIst)).toBe(86400);
  });
});
