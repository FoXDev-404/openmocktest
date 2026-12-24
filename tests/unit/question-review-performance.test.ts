import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RichText } from '@/components/RichText';
import {
  QuestionReview,
  ReviewCard,
  computeReviewFilters,
  type ReviewFilter,
} from '@/components/result/QuestionReview';
import * as questionProse from '@/lib/question-prose';
import type { OptionIndex, SolutionQuestion, TestSummary } from '@/types/domain';
import { buildResultFixtureData } from '../support/result-fixture';

function makeSolution(index: number, overrides: Partial<SolutionQuestion> = {}): SolutionQuestion {
  return {
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    externalId: String(index + 1),
    sectionCode: 'A',
    selectedIndex: 0,
    correctIndex: 0,
    timeSpentSec: 12,
    textEn: `<p>Question ${index + 1}<br />line two</p>`,
    textHi: `<p>प्रश्न ${index + 1}<br />दूसरी पंक्ति</p>`,
    optionsEn: ['<p>Opt A<br />text</p>', '<p>Opt B</p>', '<p>Opt C</p>', '<p>Opt D</p>'],
    optionsHi: ['<p>विकल्प A</p>', '<p>विकल्प B</p>', '<p>विकल्प C</p>', '<p>विकल्प D</p>'],
    passageEn: null,
    passageHi: null,
    imageUrl: null,
    chapterNameEn: 'analogy',
    chapterNameHi: 'सादृश्यता',
    chapterId: null,
    chapterSlug: null,
    partDVariant: null,
    explanationEn: `<p>Explanation ${index + 1}</p>`,
    explanationHi: `<p>समाधान ${index + 1}</p>`,
    links: null,
    ...overrides,
  };
}

function makeTestSummary(): TestSummary {
  return buildResultFixtureData().paper.test;
}

describe('RichText and QuestionReview memoization and single-pass filtering', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('wraps RichText in React.memo, returns null for empty html without running transforms, and transforms non-empty html', () => {
    expect(typeof RichText).toBe('object');
    expect((RichText as { $$typeof?: symbol }).$$typeof).toBe(Symbol.for('react.memo'));

    const reflowSpy = vi.spyOn(questionProse, 'reflowQuestionProse');
    const cleanSpy = vi.spyOn(questionProse, 'cleanQuestionTypography');

    expect(renderToStaticMarkup(createElement(RichText, { html: '', questionProse: true }))).toBe('');
    expect(renderToStaticMarkup(createElement(RichText, { html: '' }))).toBe('');
    expect(reflowSpy).not.toHaveBeenCalled();
    expect(cleanSpy).not.toHaveBeenCalled();

    const proseHtml = renderToStaticMarkup(
      createElement(RichText, { html: '<p>Alpha<br />beta</p>', questionProse: true, className: 'mt-3' }),
    );
    expect(proseHtml).toContain('question-prose mt-3');
    expect(proseHtml).toContain('Alpha beta');
    expect(reflowSpy).toHaveBeenCalledTimes(1);

    const plainHtml = renderToStaticMarkup(createElement(RichText, { html: '<p>Plain explanation</p>' }));
    expect(plainHtml).toContain('Plain explanation');
    expect(cleanSpy).toHaveBeenCalledTimes(1);
  });

  it('wraps ReviewCard in React.memo', () => {
    expect(typeof ReviewCard).toBe('object');
    expect((ReviewCard as { $$typeof?: symbol }).$$typeof).toBe(Symbol.for('react.memo'));
  });

  it('computes all six tab counts and visible items in a single pass matching existing status and filter predicates', () => {
    const solutions: SolutionQuestion[] = [
      makeSolution(0, { selectedIndex: 1, correctIndex: 1, markedForReview: true }), // right + marked + bookmarked
      makeSolution(1, { selectedIndex: 2, correctIndex: 0 }), // wrong
      makeSolution(2, { selectedIndex: null, correctIndex: 3, markedForReview: true }), // unattempted + marked
      makeSolution(3, { selectedIndex: undefined, correctIndex: 1 }), // unknown + bookmarked
      makeSolution(4, { selectedIndex: 0, correctIndex: 0 }), // right
    ];
    const bookmarkedIds = new Set([solutions[0]!.id, solutions[3]!.id]);

    const expectedCounts = {
      all: 5,
      right: 2,
      wrong: 1,
      unattempted: 1,
      marked: 2,
      bookmarked: 2,
    };

    const cases: Array<[ReviewFilter, number[]]> = [
      ['all', [0, 1, 2, 3, 4]],
      ['right', [0, 4]],
      ['wrong', [1]],
      ['unattempted', [2]],
      ['marked', [0, 2]],
      ['bookmarked', [0, 3]],
    ];

    for (const [filter, expectedIndices] of cases) {
      const { counts, visible } = computeReviewFilters(solutions, bookmarkedIds, filter);
      expect(counts).toEqual(expectedCounts);
      expect(visible.map((item) => item.index)).toEqual(expectedIndices);
      expect(visible.map((item) => item.q.id)).toEqual(expectedIndices.map((idx) => solutions[idx]!.id));
    }
  });

  it('handles empty solutions and 100-question bookmark toggles while preserving original indices', () => {
    const empty = computeReviewFilters([], new Set(), 'all');
    expect(empty.counts).toEqual({
      all: 0,
      right: 0,
      wrong: 0,
      unattempted: 0,
      marked: 0,
      bookmarked: 0,
    });
    expect(empty.visible).toEqual([]);

    const hundred = Array.from({ length: 100 }, (_, i) => {
      const mod = i % 3;
      const selectedIndex: OptionIndex | null = mod === 0 ? 0 : mod === 1 ? 1 : null;
      return makeSolution(i, {
        selectedIndex,
        correctIndex: 0,
        markedForReview: i % 10 === 0,
      });
    });

    const before = computeReviewFilters(hundred, new Set(), 'bookmarked');
    expect(before.counts).toEqual({
      all: 100,
      right: 34,
      wrong: 33,
      unattempted: 33,
      marked: 10,
      bookmarked: 0,
    });
    expect(before.visible).toEqual([]);

    const toggledId = hundred[42]!.id;
    const after = computeReviewFilters(hundred, new Set([toggledId]), 'bookmarked');
    expect(after.counts.bookmarked).toBe(1);
    expect(after.visible).toHaveLength(1);
    expect(after.visible[0]?.index).toBe(42);
    expect(after.visible[0]?.q.id).toBe(toggledId);
  });

  it('renders QuestionReview tab counts, language switches, and authenticated bookmark state accurately', () => {
    const test = makeTestSummary();
    const solutions = [
      makeSolution(0, { selectedIndex: 0, correctIndex: 0, markedForReview: true }),
      makeSolution(1, { selectedIndex: 2, correctIndex: 1 }),
      makeSolution(2, { selectedIndex: null, correctIndex: 0 }),
    ];

    const enHtml = renderToStaticMarkup(
      createElement(QuestionReview, {
        solutions,
        lang: 'en',
        authenticated: false,
        test,
        onToast: () => {},
      }),
    );

    expect(enHtml).toContain('id="q-count-all">3<');
    expect(enHtml).toContain('id="q-count-right">1<');
    expect(enHtml).toContain('id="q-count-wrong">1<');
    expect(enHtml).toContain('id="q-count-skip">1<');
    expect(enHtml).toContain('Marked for review (1)');
    expect(enHtml).toContain('Bookmarked (0)');
    expect(enHtml).toContain('Question 1 line two');

    const hiHtml = renderToStaticMarkup(
      createElement(QuestionReview, {
        solutions,
        lang: 'hi',
        authenticated: true,
        test,
        onToast: () => {},
      }),
    );

    expect(hiHtml).toContain('प्रश्न 1 दूसरी पंक्ति');
    expect(hiHtml).toContain('समीक्षा के लिए चिह्नित (1)');
    expect(hiHtml).toContain('बुकमार्क किए गए (0)');
  });
});
