import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PyqListingClient } from '@/components/graduate/PyqListingClient';
import { formatIsoDateLabelShort, parseTrackShifts } from '@/lib/ntpc-graduate';
import { PYQ_PAGE_SIZE, paginatePyqs, paginationModel } from '@/lib/pyq-listing';
import type { CatalogTest } from '@/server/catalog';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

function sampleTest(slug: string, kind: CatalogTest['kind']): CatalogTest {
  return {
    slug,
    setSlug: slug.replace(/^rrb-ntpc-/, ''),
    examSlug: 'rrb-ntpc',
    kind,
    titleEn: slug,
    titleHi: slug,
    durationSec: 5400,
    totalQuestions: 100,
    totalMarks: '100',
    marksCorrect: '1.00',
    marksWrong: '0.33',
    isFree: true,
  };
}

function graduateShifts(count = 24) {
  const tests: CatalogTest[] = [];
  for (let day = 0; day < 8; day += 1) {
    const date = `2026-03-${String(16 + day).padStart(2, '0')}`;
    for (let shift = 1; shift <= 3; shift += 1) {
      for (const lang of ['en', 'hi'] as const) {
        tests.push(
          sampleTest(`rrb-ntpc-graduate-${date}-shift-${shift}-${lang}`, 'pyq_shift'),
        );
      }
    }
  }
  return parseTrackShifts(tests, 'graduate').slice(0, count);
}

function undergraduateShifts() {
  return parseTrackShifts(
    [
      sampleTest('rrb-ntpc-undergraduate-2025-08-07-shift-1-en', 'pyq_shift'),
      sampleTest('rrb-ntpc-undergraduate-2025-08-07-shift-1-hi', 'pyq_shift'),
    ],
    'undergraduate',
  );
}

describe('formatIsoDateLabelShort', () => {
  it('formats English short dates', () => {
    expect(formatIsoDateLabelShort('2026-03-16', 'en')).toBe('16 Mar 2026');
    expect(formatIsoDateLabelShort('2025-08-07', 'en')).toBe('7 Aug 2025');
    expect(formatIsoDateLabelShort('2026-03-27', 'en')).toBe('27 Mar 2026');
  });

  it('formats Hindi short dates', () => {
    expect(formatIsoDateLabelShort('2026-03-16', 'hi')).toBe('16 मार्च 2026');
    expect(formatIsoDateLabelShort('2025-08-07', 'hi')).toBe('7 अग॰ 2025');
    expect(formatIsoDateLabelShort('2026-03-27', 'hi')).toBe('27 मार्च 2026');
  });

  it('returns the raw value for invalid ISO dates', () => {
    expect(formatIsoDateLabelShort('invalid', 'en')).toBe('invalid');
    expect(formatIsoDateLabelShort('2026-99-16', 'hi')).toBe('2026-99-16');
    expect(formatIsoDateLabelShort('2026-03-00', 'en')).toBe('2026-03-00');
  });
});

describe('paginatePyqs', () => {
  const items = Array.from({ length: 24 }, (_, index) => index + 1);

  it('uses a page size of 6', () => {
    expect(PYQ_PAGE_SIZE).toBe(6);
  });

  it('returns the first page with a one-based range', () => {
    const page = paginatePyqs(items, 1);
    expect(page.page).toBe(1);
    expect(page.totalPages).toBe(4);
    expect(page.items).toEqual([1, 2, 3, 4, 5, 6]);
    expect(page.rangeStart).toBe(1);
    expect(page.rangeEnd).toBe(6);
  });

  it('returns the last page and clamps out-of-range requests', () => {
    const last = paginatePyqs(items, 4);
    expect(last.page).toBe(4);
    expect(last.items).toEqual([19, 20, 21, 22, 23, 24]);
    expect(last.rangeStart).toBe(19);
    expect(last.rangeEnd).toBe(24);

    const high = paginatePyqs(items, 99);
    expect(high.page).toBe(4);
    expect(high.items).toEqual(last.items);

    expect(paginatePyqs(items, 0).page).toBe(1);
    expect(paginatePyqs(items, -3).page).toBe(1);
    expect(paginatePyqs(items, Number.NaN).page).toBe(1);
  });

  it('handles partial last pages and custom page sizes', () => {
    const page = paginatePyqs(Array.from({ length: 8 }, (_, index) => index + 1), 2);
    expect(page.totalPages).toBe(2);
    expect(page.items).toEqual([7, 8]);
    expect(page.rangeStart).toBe(7);
    expect(page.rangeEnd).toBe(8);

    const three = paginatePyqs(items, 2, 10);
    expect(three.totalPages).toBe(3);
    expect(three.items).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(three.rangeStart).toBe(11);
    expect(three.rangeEnd).toBe(20);
  });

  it('returns an empty first page for empty input', () => {
    const page = paginatePyqs([], 3);
    expect(page).toEqual({
      page: 1,
      totalPages: 1,
      items: [],
      rangeStart: 0,
      rangeEnd: 0,
    });
  });
});

describe('paginationModel', () => {
  it('returns no tokens when there are no pages', () => {
    expect(paginationModel(1, 0)).toEqual([]);
  });

  it('lists all pages when there are six or fewer', () => {
    expect(paginationModel(1, 1)).toEqual([1]);
    expect(paginationModel(1, 4)).toEqual([1, 2, 3, 4]);
    expect(paginationModel(1, 6)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('shows a leading window at the start', () => {
    expect(paginationModel(1, 10)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 10]);
    expect(paginationModel(3, 10)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 10]);
  });

  it('shows a centered window in the middle', () => {
    expect(paginationModel(4, 10)).toEqual([1, 'ellipsis', 3, 4, 5, 'ellipsis', 10]);
    expect(paginationModel(5, 10)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]);
    expect(paginationModel(6, 10)).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 10]);
  });

  it('shows a trailing window at the end', () => {
    expect(paginationModel(8, 10)).toEqual([1, 'ellipsis', 6, 7, 8, 9, 10]);
    expect(paginationModel(10, 10)).toEqual([1, 'ellipsis', 6, 7, 8, 9, 10]);
  });

  it('clamps the current page and respects maxVisible', () => {
    expect(paginationModel(99, 10)).toEqual([1, 'ellipsis', 6, 7, 8, 9, 10]);
    expect(paginationModel(1, 7)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 7]);
    expect(paginationModel(1, 12, 3)).toEqual([1, 2, 3, 'ellipsis', 12]);
  });
});

describe('PyqListingClient server render', () => {
  it('renders the heading, filters, six table rows, footer range and pagination', () => {
    const shifts = graduateShifts();
    expect(shifts).toHaveLength(24);
    const html = renderToStaticMarkup(
      createElement(PyqListingClient, {
        track: 'graduate',
        shifts,
        years: ['2026'],
        lang: 'en',
      }),
    );

    expect(html).toContain('Previous Year Questions (PYQs)');
    expect(html).toContain(
      'Practise real RRB NTPC questions from past years and get exam-ready.',
    );
    expect(html).toContain('aria-label="Exam"');
    expect(html).toContain('aria-label="Year"');
    expect(html).toContain('aria-label="Shift"');
    expect(html).toContain('aria-label="Status"');
    expect(html).toContain('RRB NTPC Graduate');
    expect(html).toContain('RRB NTPC Undergraduate');
    expect(html).toContain('Exam / Year');
    expect(html).toContain('Date');
    expect(html).toContain('Questions');
    expect(html).toContain('Action');

    const rows = html.match(/class="grad-pyq-row"/g) ?? [];
    expect(rows).toHaveLength(PYQ_PAGE_SIZE);
    expect(html).toContain('RRB NTPC Graduate – PYQ (2026)');
    expect(html).toContain('<time dateTime="2026-03-23">23 Mar 2026</time>');
    expect(html).toContain('Shift 1');
    expect(html).toContain('>100<');
    expect(html).toMatch(/href="\/rrb-ntpc-graduate\/pyq\/cbt-1-23-march-2026-shift-1\/?"/);
    expect(html).toMatch(
      /href="\/rrb-ntpc-graduate\/pyq\/cbt-1-23-march-2026-shift-1\/attempt\/?\?lang=en(?:&amp;|&)start=1"/,
    );
    expect(html).toContain('Showing 1–6 of 24 PYQs');
    expect(html).toContain('aria-label="PYQ pages"');
    expect(html).toContain('aria-label="Go to page 1"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('aria-label="Go to page 2"');
    expect(html).toContain('aria-label="Next page"');
    expect(html).not.toContain('aria-label="Previous page"');
  });

  it('renders Undergraduate English and Hindi row labels and short dates', () => {
    const shifts = undergraduateShifts();
    const en = renderToStaticMarkup(
      createElement(PyqListingClient, {
        track: 'undergraduate',
        shifts,
        years: ['2025'],
        lang: 'en',
      }),
    );
    expect(en).toContain('RRB NTPC Undergraduate – PYQ (2025)');
    expect(en).toContain('<time dateTime="2025-08-07">7 Aug 2025</time>');
    expect(en).toContain('Shift 1');
    expect(en).toContain('Showing 1–1 of 1 PYQs');

    const hi = renderToStaticMarkup(
      createElement(PyqListingClient, {
        track: 'undergraduate',
        shifts,
        years: ['2025'],
        lang: 'hi',
      }),
    );
    expect(hi).toContain('पिछले वर्षों के प्रश्न (PYQs)');
    expect(hi).toContain('आरआरबी एनटीपीसी अंडरग्रेजुएट – PYQ (2025)');
    expect(hi).toContain('<time dateTime="2025-08-07">7 अग॰ 2025</time>');
    expect(hi).toContain('शिफ्ट 1');
    expect(hi).toContain('कुल 1 PYQs में से 1–1 दिख रहे हैं');
  });

  it('renders the empty state without pagination when no shifts match', () => {
    const html = renderToStaticMarkup(
      createElement(PyqListingClient, {
        track: 'graduate',
        shifts: [],
        years: ['2026'],
        lang: 'en',
      }),
    );
    expect(html).toContain('No PYQ papers match these filters.');
    expect(html).toContain('Reset Filters');
    expect(html).not.toContain('grad-pyq-row');
    expect(html).not.toContain('aria-label="PYQ pages"');
  });
});
