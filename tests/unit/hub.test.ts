import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Explorer } from '@/components/hub/Explorer';
import { ExamPage, GlobalList, formatCatalogBadgeLabel } from '@/components/hub/CatalogPages';
import { POST } from '@/app/api/diagnostic/route';
import { testPath } from '@/config/routes';
import type { CatalogTest } from '@/server/catalog';
import fixture from '../fixtures/exam-hub.json';
vi.mock('server-only', () => ({}));
vi.mock('@/server/catalog', () => ({
  getChapterDirectories: async () => [],
  getExamPublishedCounts: async () => ({
    'rrb-ntpc-graduate': { shifts: 24, uniqueDrills: 473, mocks: 0 },
    'rrb-ntpc-undergraduate': { shifts: 57, uniqueDrills: 0, mocks: 0 },
    'ssc-cgl': { shifts: 0, uniqueDrills: 12, mocks: 0 },
    'ssc-gd': { shifts: 0, uniqueDrills: 0, mocks: 3 },
  }),
  getExam: async () => ({
    exam: { nameEn: 'SSC GD' },
    sections: [{ id: 'math', nameEn: 'Mathematics', nameHi: 'गणित', questionCount: 20 }],
    tests: Array.from(
      { length: 7 },
      (_, i) =>
        ({
          examSlug: 'ssc-gd',
          slug: 'ssc-gd-set-' + i,
          setSlug: 'set-' + i,
          kind: 'full',
          titleEn: 'Set ' + i,
          titleHi: 'सेट ' + i,
          totalQuestions: 80,
          totalMarks: '160',
          durationSec: 3600,
          marksCorrect: '1.00',
          marksWrong: '0.33',
          isFree: i !== 0,
        }) satisfies CatalogTest,
    ),
  }),
}));
it('limits each hub group to five rows but keeps the full count and list', async () => {
  const render = async (view: 'hub' | 'mock') =>
    renderToStaticMarkup(await ExamPage({ slug: 'ssc-gd', view }));
  const hub = await render('hub');
  expect(hub.match(/<article/g)).toHaveLength(5);
  expect(hub).toContain('Full Mocks (7)');
  expect(hub).toContain('गणित');
  expect(hub).toContain('Set 4');
  expect(hub).not.toContain('Set 5');
  expect(hub.match(/Free • Zero OTP<\/span>/g)).toHaveLength(4);
  expect(hub).toContain('Fast. Free. Real Exam Practice.');
  const list = await render('mock');
  expect(list).toContain('Set 6');
  expect(list).toContain('id="subject-wise"');
});
it('renders the complete 24-card mockup fixture with direct test links', () => {
  const tests: CatalogTest[] = fixture.map((row) => ({
    examSlug: 'rrb-ntpc',
    slug: 'rrb-ntpc-' + row.id,
    setSlug: row.id,
    kind: row.cat === 'pyq' ? 'pyq_shift' : row.cat === 'sectional' ? 'subject' : 'full',
    titleEn: row.title,
    titleHi: row.title,
    totalQuestions: parseInt(row.meta),
    totalMarks: '100',
    durationSec: 5400,
    marksCorrect: '1.00',
    marksWrong: '0.33',
    isFree: true,
  }));
  const html = renderToStaticMarkup(createElement(Explorer, { tests }));
  expect(tests).toHaveLength(24);
  for (const test of tests) expect(html).toContain('href="' + testPath(test) + '"');
  for (const text of [
    'All (24)',
    'CBT 1 Full Mocks (6)',
    'CBT 2 Mocks (4)',
    'Shift-Wise PYQs (8)',
    'Sectional Drills (6)',
  ])
    expect(html).toContain(text);
});
it('grades diagnostic responses on the server and withholds unanswered solutions', async () => {
  const submit = (answers: unknown[]) =>
    POST(
      new Request('http://localhost/api/diagnostic/', { method: 'POST', body: JSON.stringify({ answers }) }),
    );
  expect((await submit([4, null, null, null, null])).status).toBe(400);
  const result = await (await submit([0, 0, 0, 0, null])).json();
  expect(result.data).toMatchObject({ score: 0, correct: 1, wrong: 3 });
  expect(result.data.review[4]).toBeNull();
});

it('formats catalog badges without zero counts and keeps card titles and arrows on one flex row', async () => {
  expect(formatCatalogBadgeLabel(24, 473, 0)).toBe('24 Shifts • 473 Drills');
  expect(formatCatalogBadgeLabel(57, 0, 0)).toBe('57 Shifts');
  expect(formatCatalogBadgeLabel(1, 0, 0)).toBe('1 Shift');
  expect(formatCatalogBadgeLabel(0, 12, 0)).toBe('12 Drills');
  expect(formatCatalogBadgeLabel(0, 1, 0)).toBe('1 Drill');
  expect(formatCatalogBadgeLabel(1, 1, 0)).toBe('1 Shift • 1 Drill');
  expect(formatCatalogBadgeLabel(0, 0, 3)).toBe('3 Live');
  expect(formatCatalogBadgeLabel(0, 0, 0)).toBe('Coming Soon');

  const html = renderToStaticMarkup(await GlobalList({ view: 'mock' }));
  expect(html).toContain('24 Shifts • 473 Drills');
  expect(html).toContain('57 Shifts');
  expect(html).toContain('12 Drills');
  expect(html).toContain('3 Live');
  expect(html).toContain('Coming Soon');
  expect(html).not.toContain('0 Drills');
  expect(html).not.toContain('0 Shifts');
  expect(html).toContain('class="flex min-w-0 items-center gap-1.5"');
  expect(html).toContain('<span class="truncate">RRB NTPC Undergraduate</span>');
  expect(html).toContain('<span class="shrink-0" aria-hidden="true">→</span>');
});
