import { describe, expect, it } from 'vitest';
import {
  gradeAttempt, percentileFromHistogram, scoreBand, topStrongest, topWeakest, typingResult,
  type GradingQuestion,
} from '@/lib/grading';
import type { OptionIndex, PartDChoice } from '@/types/domain';
import resultFixture from '../fixtures/result.json';

function chapter(id: string) {
  return { id, slug: id, nameEn: id, nameHi: id };
}

function question(id: string, chapterId: string | null, answer: OptionIndex = 0): GradingQuestion {
  return { id, chapterId, correct_index: answer, section: 'A', partDVariant: null };
}

const sscMarks = { correct: 2, wrong: 0.25 };

function balancedAttempt(variant: PartDChoice) {
  const fixtureChapters = resultFixture.chapters;
  const activeChapters = [
    ...fixtureChapters.A, ...fixtureChapters.B, ...fixtureChapters.C, ...fixtureChapters[`D_${variant}`],
  ];
  const scores = new Map(Object.entries(resultFixture.profiles.balanced.scores));
  const questions: GradingQuestion[] = [];
  const responses: Record<string, { sel: number }> = {};
  for (const row of activeChapters) {
    const [right, wrong] = scores.get(row.id) ?? [];
    if (right === undefined || wrong === undefined) throw new Error(`Missing fixture counts for ${row.id}`);
    for (let i = 0; i < row.total; i++) {
      const id = `${row.id}-${i}`;
      const answer = ([0, 1, 2, 3] as const)[i % 4] ?? 0;
      questions.push({ ...question(id, row.id, answer), section: row.sec, partDVariant: row.sec === 'D' ? variant : null });
      if (i < right + wrong) responses[id] = { sel: i < right ? answer : (answer + 1) % 4 };
    }
  }
  // The catalog includes both languages, but a candidate only sees one Part D.
  const chapters = Object.values(fixtureChapters).flat().map((row) => ({
    ...chapter(row.id), nameEn: row.en, nameHi: row.hi,
  }));
  return gradeAttempt({ questions, responses, chapters, marks: sscMarks });
}

describe('gradeAttempt', () => {
  it.each([
    [100, 0, 1 / 3, 100],
    [0, 100, 1 / 3, -33.33],
    [0, 0, 1 / 3, 0],
    [41, 11, 1 / 3, 37.33],
    [41, 11, 0.25, 38.25],
    [41, 11, 0, 41],
  ] as const)('grades %i correct and %i wrong with a %f penalty including reviewed answers', (right, wrong, penalty, expected) => {
    const questions = Array.from({ length: 100 }, (_, i) => question(String(i), null));
    const responses = Object.fromEntries(questions.slice(0, right + wrong).map(({ id }, i) =>
      [id, { sel: i < right ? 0 : 1, m: true, t: 2 }]));
    expect(gradeAttempt({ questions, responses, chapters: [], marks: { correct: 1, wrong: penalty } }))
      .toMatchObject({ score: expected, correct: right, wrong, unattempted: 100 - right - wrong });
  });

  it.each(['hindi', 'english'] as const)('reproduces the balanced result for the %s paper', (variant) => {
    const grade = balancedAttempt(variant);
    expect(grade).toMatchObject({
      correct: 58, wrong: 10, unattempted: 12, attempted: 68,
      score: 113.5, totalMarks: 160, accuracy: 85.29, scoreBand: 'mid',
    });
    const rows = resultFixture.chapters;
    const expected = [...rows.A, ...rows.B, ...rows.C, ...rows[`D_${variant}`]];
    const scores = new Map(Object.entries(resultFixture.profiles.balanced.scores));
    expect(grade.chapters.map((row) => row.chapterId)).toEqual(expected.map((row) => row.id));
    for (const row of grade.chapters) {
      expect([row.right, row.wrong]).toEqual(scores.get(row.chapterId));
    }
    expect(grade.chapters.find((row) => row.chapterId === 'a2')).toEqual({
      chapterId: 'a2', chapterSlug: 'a2', nameEn: rows.A[1]?.en, nameHi: rows.A[1]?.hi,
      sectionCode: 'A', total: 3, right: 2, wrong: 1, attempted: 3, unattempted: 0,
      maxMarks: 6, netMarks: 3.75, accuracy: 66.67, status: 'average',
    });
  });

  it('grades zero-based indices and ignores invalid selections and unrelated response IDs', () => {
    const selections = [0, 1, 2, 3, 3, -1, 4, 0.5, '0', false, null, undefined, NaN];
    const answers: OptionIndex[] = [0, 1, 2, 3];
    const questions = selections.map((_, i) => question(String(i), 'a', answers[i] ?? 0));
    const responses = Object.fromEntries(selections.map((sel, i) => [String(i), { sel }]));
    const grade = gradeAttempt({
      questions: [...questions, question('missing', 'a')], chapters: [chapter('a')], marks: sscMarks,
      responses: { ...responses, unrelated: { sel: 0 } },
    });
    expect(grade).toMatchObject({ attempted: 5, correct: 4, wrong: 1, unattempted: 9, accuracy: 80, score: 7.75 });
  });

  it('counts questions without a chapter in the paper total', () => {
    const grade = gradeAttempt({
      questions: [question('q', null)], responses: { q: { sel: 0 } }, marks: sscMarks, chapters: [],
    });
    expect(grade).toMatchObject({ score: 2, totalMarks: 2, attempted: 1, chapters: [] });
  });

  it('returns zero scores for an empty paper', () => {
    expect(gradeAttempt({ questions: [], responses: {}, chapters: [], marks: sscMarks })).toEqual({
      score: 0, totalMarks: 0, correct: 0, wrong: 0, attempted: 0, unattempted: 0, accuracy: 0,
      chapters: [], scoreBand: 'low',
    });
  });

  it.each([1 / 3, 0.3333333333])('deducts one mark for three NTPC mistakes with penalty %s', (penalty) => {
    const chapters = ['a', 'b', 'c'].map(chapter);
    const questions = [...chapters.map(({ id }) => question(id, id)), question('skip', 'a')];
    const input = { chapters, questions, marks: { correct: 1, wrong: penalty } };
    const wrong = { a: { sel: 1 }, b: { sel: 1 }, c: { sel: 1 } };
    const grade = gradeAttempt({ ...input, responses: wrong });
    expect(grade).toMatchObject({ score: -1, totalMarks: 4, wrong: 3, unattempted: 1, accuracy: 0 });
    expect(grade.chapters.map((row) => row.netMarks)).toEqual([-0.33, -0.33, -0.33]);
    expect(gradeAttempt({ ...input, responses: { ...wrong, skip: { sel: 0 } } }).score).toBe(0);
  });

  it.each([
    [8000, 10000, 80, 'strong'], [7999, 10000, 79.99, 'average'],
    [6500, 10000, 65, 'average'], [6499, 10000, 64.99, 'needs_focus'],
    [0, 0, 0, 'needs_focus'],
  ] as const)('classifies %i correct out of %i attempted', (right, attempted, accuracy, status) => {
    const questions = Array.from({ length: attempted + 1 }, (_, i) => question(String(i), 'a'));
    const responses = Object.fromEntries(questions.slice(0, attempted)
      .map(({ id }, i) => [id, { sel: i < right ? 0 : 1 }]));
    const grade = gradeAttempt({ questions, responses, chapters: [chapter('a')], marks: sscMarks });
    expect(grade.chapters[0]).toMatchObject({ accuracy, status, attempted, unattempted: 1 });
  });
});

describe('chapter rankings', () => {
  function rankedRows() {
    const selections = {
      mixed: [0, 0, 0, 1], perfect: [0, 0], highest: [0, 0, 0],
      skipped: [null, null], missed: [1], blank: [null],
    };
    const questions: GradingQuestion[] = [];
    const responses: Record<string, { sel: number | null }> = {};
    for (const [key, choices] of Object.entries(selections)) {
      for (const [i, sel] of choices.entries()) {
        const id = `${key}-${i}`;
        questions.push(question(id, key));
        responses[id] = { sel };
      }
    }
    return gradeAttempt({
      questions, responses, chapters: Object.keys(selections).map(chapter), marks: { correct: 1, wrong: 1 },
    }).chapters;
  }

  it('ranks attempted chapters by net marks, then accuracy', () => {
    const rows = Object.freeze(rankedRows());
    expect(topStrongest(rows).map((row) => row.chapterId)).toEqual(['highest', 'perfect', 'mixed']);
    expect(topStrongest(rows, 10).map((row) => row.chapterId)).toEqual(['highest', 'perfect', 'mixed', 'missed']);
  });

  it('ranks weighted wrong and skipped counts, prioritizing wrong answers over skipped-only chapters', () => {
    const rows = Object.freeze(rankedRows());
    expect(topWeakest(rows).map((row) => row.chapterId)).toEqual(['missed', 'mixed', 'skipped']);
    expect(topWeakest(rows, 1).map((row) => row.chapterId)).toEqual(['missed']);
    expect(topWeakest(rows.filter((row) => row.accuracy === 100))).toEqual([]);
  });
});

describe('score bands and percentiles', () => {
  it.each([
    [89.99, 160, 'low'], [90, 160, 'mid'], [119.99, 160, 'mid'], [120, 160, 'high'],
    [56.25, 100, 'mid'], [-1, 100, 'low'],
  ] as const)('classifies a score of %s out of %s', (score, total, expected) => {
    expect(scoreBand(score, total)).toBe(expected);
  });

  it('hides the percentile below 30 attempts and counts ties at their midpoint', () => {
    expect(percentileFromHistogram([], 0)).toBeNull();
    expect(percentileFromHistogram([{ bucket: 0, count: 29 }], 0)).toBeNull();
    const buckets = [{ bucket: 4, count: 9 }, { bucket: -1, count: 5 }, { bucket: 2, count: 16 }];
    expect(percentileFromHistogram(buckets, 2)).toBe(43.3);
    expect(percentileFromHistogram(buckets, 1)).toBe(16.7);
    expect(percentileFromHistogram(buckets, -2)).toBe(0);
    expect(percentileFromHistogram(buckets, 5)).toBe(100);
  });
});

describe('typingResult', () => {
  it.each([
    [0, 0, 0, 0, 100], [3, 2, 0, 24, 67], [5, 5, -1, 60, 100],
    [12, 9, 5, 22, 75], [4, 0, 60, 0, 0],
  ])('scores %i typed and %i correct characters in %i seconds', (typedChars, correctChars, elapsedSec, wpm, accuracy) => {
    expect(typingResult({ typedChars, correctChars, elapsedSec })).toEqual({ wpm, accuracy });
  });
});
