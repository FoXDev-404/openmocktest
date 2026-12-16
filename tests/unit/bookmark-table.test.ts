import { describe, expect, it } from 'vitest';
import {
  bookmarkFilterOptions,
  bookmarkQuestionHtml,
  bookmarkSubjectKey,
  bookmarkSubjectLabel,
  bookmarkTestTitle,
  filterBookmarks,
  paginateBookmarks,
  pickBookmarkPapers,
  plainPreview,
  type BookmarkPaperLinkLike,
  type BookmarkRowLike,
} from '@/lib/bookmark-table';
import type { MockTestKind } from '@/types/domain';

describe('plainPreview', () => {
  it('strips tags, keeps text and decodes entities once', () => {
    expect(plainPreview('<p>What is <b>2 + 2</b>?</p>')).toBe('What is 2 + 2?');
    expect(plainPreview('Line<br>break')).toBe('Line break');
    expect(plainPreview('A &amp; B&nbsp;&lt; C')).toBe('A & B < C');
    expect(plainPreview('&#8377;5 &quot;only&quot;')).toBe('₹5 "only"');
    expect(plainPreview('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;');
    expect(plainPreview(null)).toBe('');
    expect(plainPreview('')).toBe('');
  });
});

const row1: BookmarkRowLike = {
  question_id: 'q1',
  note: 'Revise algebra',
  question: { textEn: '<p>What is <b>x</b>?</p>', textHi: '<p>हिंदी प्रश्न</p>' },
  paper: {
    qNo: 18,
    subjectCode: 'A',
    subjectNameEn: 'General Awareness',
    subjectNameHi: 'सामान्य जागरूकता',
    testSlug: 'mock-05',
    testTitleEn: 'Mock Test 05',
    testTitleHi: 'मॉक टेस्ट 05',
  },
};
const row2: BookmarkRowLike = {
  question_id: 'q2',
  note: null,
  question: { textEn: 'Solve 2 + 2', textHi: 'हल करें 2 + 2' },
  paper: {
    qNo: 3,
    subjectCode: 'B',
    subjectNameEn: 'Mathematics',
    subjectNameHi: 'गणित',
    testSlug: 'pyq-01',
    testTitleEn: 'PYQ 01',
    testTitleHi: 'पीवाईक्यू 01',
  },
};
const row3: BookmarkRowLike = {
  question_id: 'q3',
  note: 'No paper note',
  question: { textEn: 'Unlinked question', textHi: null },
  paper: null,
};
const rows: BookmarkRowLike[] = [row1, row2, row3];

describe('bookmark row helpers', () => {
  it('picks current-language question html with fallback', () => {
    expect(bookmarkQuestionHtml(row1, 'en')).toBe('<p>What is <b>x</b>?</p>');
    expect(bookmarkQuestionHtml(row1, 'hi')).toBe('<p>हिंदी प्रश्न</p>');
    expect(bookmarkQuestionHtml(row3, 'hi')).toBe('Unlinked question');
    expect(bookmarkQuestionHtml({ ...row1, question: null }, 'en')).toBeNull();
  });

  it('derives subject keys and localized labels', () => {
    expect(bookmarkSubjectKey(row1)).toBe('A:General Awareness');
    expect(bookmarkSubjectKey(row3)).toBeNull();
    expect(bookmarkSubjectLabel(row1, 'en')).toBe('General Awareness');
    expect(bookmarkSubjectLabel(row1, 'hi')).toBe('सामान्य जागरूकता');
    expect(bookmarkSubjectLabel(row3, 'en')).toBeNull();
    expect(bookmarkTestTitle(row1, 'en')).toBe('Mock Test 05');
    expect(bookmarkTestTitle(row1, 'hi')).toBe('मॉक टेस्ट 05');
    expect(bookmarkTestTitle(row3, 'hi')).toBeNull();
  });
});

describe('filterBookmarks', () => {
  const all = { query: '', subject: 'all', test: 'all' };
  const ids = (list: readonly BookmarkRowLike[]) => list.map((row) => row.question_id);

  it('searches the question text in the current language', () => {
    expect(ids(filterBookmarks(rows, { ...all, query: 'हिंदी' }, 'hi'))).toEqual(['q1']);
    expect(ids(filterBookmarks(rows, { ...all, query: 'हिंदी' }, 'en'))).toEqual([]);
    expect(ids(filterBookmarks(rows, { ...all, query: 'what is x' }, 'en'))).toEqual(['q1']);
    expect(ids(filterBookmarks(rows, { ...all, query: 'solve 2 + 2' }, 'hi'))).toEqual([]);
    expect(ids(filterBookmarks(rows, { ...all, query: 'हल करें' }, 'hi'))).toEqual(['q2']);
    expect(ids(filterBookmarks(rows, { ...all, query: 'हल करें' }, 'en'))).toEqual([]);
  });

  it('searches notes, subjects and test titles case-insensitively', () => {
    expect(ids(filterBookmarks(rows, { ...all, query: 'REVISE ALGEBRA' }, 'en'))).toEqual(['q1']);
    expect(ids(filterBookmarks(rows, { ...all, query: 'general awareness' }, 'en'))).toEqual(['q1']);
    expect(ids(filterBookmarks(rows, { ...all, query: 'mock test 05' }, 'en'))).toEqual(['q1']);
    expect(ids(filterBookmarks(rows, { ...all, query: 'गणित' }, 'hi'))).toEqual(['q2']);
    expect(ids(filterBookmarks(rows, { ...all, query: 'unlinked' }, 'en'))).toEqual(['q3']);
  });

  it('filters by subject key and test slug', () => {
    expect(ids(filterBookmarks(rows, { ...all, subject: 'B:Mathematics' }, 'en'))).toEqual(['q2']);
    expect(ids(filterBookmarks(rows, { ...all, test: 'mock-05' }, 'en'))).toEqual(['q1']);
    expect(
      ids(filterBookmarks(rows, { query: '2 + 2', subject: 'B:Mathematics', test: 'pyq-01' }, 'en')),
    ).toEqual(['q2']);
    expect(ids(filterBookmarks(rows, { ...all, subject: 'B:Mathematics', test: 'mock-05' }, 'en'))).toEqual([]);
  });

  it('returns every row for all filters and whitespace queries', () => {
    expect(ids(filterBookmarks(rows, all, 'en'))).toEqual(['q1', 'q2', 'q3']);
    expect(ids(filterBookmarks(rows, { ...all, query: '   ' }, 'en'))).toEqual(['q1', 'q2', 'q3']);
  });
});

describe('bookmarkFilterOptions', () => {
  it('returns unique sorted subjects and tests, skipping rows without paper', () => {
    expect(bookmarkFilterOptions(rows, 'en')).toEqual({
      subjects: [
        { key: 'A:General Awareness', label: 'General Awareness' },
        { key: 'B:Mathematics', label: 'Mathematics' },
      ],
      tests: [
        { key: 'mock-05', label: 'Mock Test 05' },
        { key: 'pyq-01', label: 'PYQ 01' },
      ],
    });
    const hi = bookmarkFilterOptions(rows, 'hi');
    expect(hi.subjects.map((option) => option.label).sort()).toEqual(['गणित', 'सामान्य जागरूकता'].sort());
    expect(hi.tests.map((option) => option.label).sort()).toEqual(['पीवाईक्यू 01', 'मॉक टेस्ट 05'].sort());
    expect(hi.subjects).toHaveLength(2);
    expect(hi.tests).toHaveLength(2);
  });
});

describe('paginateBookmarks', () => {
  const twelve = Array.from({ length: 12 }, (_, index) => index + 1);

  it('returns five rows per page with one-based ranges', () => {
    const first = paginateBookmarks(twelve, 1);
    expect(first.items).toEqual([1, 2, 3, 4, 5]);
    expect(first).toMatchObject({ page: 1, pageCount: 3, from: 1, to: 5, total: 12 });
    const last = paginateBookmarks(twelve, 3);
    expect(last.items).toEqual([11, 12]);
    expect(last).toMatchObject({ page: 3, pageCount: 3, from: 11, to: 12, total: 12 });
  });

  it('clamps pages into range', () => {
    expect(paginateBookmarks(twelve, 99).page).toBe(3);
    expect(paginateBookmarks(twelve, 0).page).toBe(1);
    expect(paginateBookmarks(twelve, Number.NaN).page).toBe(1);
  });

  it('returns an empty first page for no rows', () => {
    expect(paginateBookmarks([], 4)).toEqual({
      page: 1,
      pageCount: 1,
      items: [],
      from: 0,
      to: 0,
      total: 0,
    });
  });
});

function paperLink(
  questionId: string,
  kind: MockTestKind,
  testSlug: string,
): BookmarkPaperLinkLike {
  return {
    questionId,
    kind,
    testSlug,
    position: 1,
    sectionCode: 'A',
    sectionNameEn: 'General Awareness',
    sectionNameHi: 'सामान्य जागरूकता',
    testTitleEn: 'Test',
    testTitleHi: 'टेस्ट',
  };
}

describe('pickBookmarkPapers', () => {
  it('prefers main papers by kind priority and ties by slug', () => {
    const picked = pickBookmarkPapers([
      paperLink('q1', 'pyq_chapter', 'drill-a'),
      paperLink('q1', 'pyq_shift', 'paper-b'),
      paperLink('q1', 'full', 'mock-c'),
      paperLink('q2', 'full', 'full-z'),
      paperLink('q2', 'full', 'full-a'),
      paperLink('q3', 'pyq_subject', 'sub-b'),
      paperLink('q3', 'pyq_chapter', 'drill-c'),
      paperLink('q4', 'subject', 'subj-z'),
      paperLink('q4', 'pyq_shift', 'shift-a'),
    ]);
    expect(picked.get('q1')?.testSlug).toBe('mock-c');
    expect(picked.get('q2')?.testSlug).toBe('full-a');
    expect(picked.get('q3')?.testSlug).toBe('sub-b');
    expect(picked.get('q4')?.testSlug).toBe('shift-a');
  });

  it('maps questions independently and handles empty input', () => {
    expect(pickBookmarkPapers([]).size).toBe(0);
    const picked = pickBookmarkPapers([
      paperLink('q1', 'subject', 's1'),
      paperLink('q2', 'pyq_subject', 'p2'),
    ]);
    expect([...picked.keys()].sort()).toEqual(['q1', 'q2']);
    expect(picked.get('q1')?.kind).toBe('subject');
    expect(picked.get('q2')?.kind).toBe('pyq_subject');
  });
});
