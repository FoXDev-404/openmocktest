import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Explorer } from '@/components/hub/Explorer';
import { ExamPage } from '@/components/hub/CatalogPages';
import type { CatalogTest } from '@/server/catalog';

const shiftTests: CatalogTest[] = [
  {
    examSlug: 'ssc-cgl',
    slug: 'ssc-cgl-2025-09-13-shift-2-en',
    setSlug: '2025-09-13-shift-2-en',
    kind: 'pyq_shift',
    titleEn: 'SSC CGL Tier 1 (13 Sep 2025, Shift 2) - English',
    titleHi: 'एसएससी सीजीएल टियर 1 (13 सितंबर 2025, शिफ्ट 2) - अंग्रेज़ी',
    totalQuestions: 96,
    totalMarks: '192.00',
    durationSec: 3600,
    marksCorrect: '2.00',
    marksWrong: '0.5000000000',
    isFree: true,
  },
  {
    examSlug: 'ssc-cgl',
    slug: 'ssc-cgl-2025-09-13-shift-2-hi',
    setSlug: '2025-09-13-shift-2-hi',
    kind: 'pyq_shift',
    titleEn: 'SSC CGL Tier 1 (13 Sep 2025, Shift 2) - Hindi',
    titleHi: 'एसएससी सीजीएल टियर 1 (13 सितंबर 2025, शिफ्ट 2) - हिन्दी',
    totalQuestions: 96,
    totalMarks: '192.00',
    durationSec: 3600,
    marksCorrect: '2.00',
    marksWrong: '0.5000000000',
    isFree: true,
  },
  {
    examSlug: 'ssc-cgl',
    slug: 'ssc-cgl-2025-09-12-shift-1-en',
    setSlug: '2025-09-12-shift-1-en',
    kind: 'pyq_shift',
    titleEn: 'SSC CGL Tier 1 (12 Sep 2025, Shift 1) - English',
    titleHi: 'एसएससी सीजीएल टियर 1 (12 सितंबर 2025, शिफ्ट 1) - अंग्रेज़ी',
    totalQuestions: 100,
    totalMarks: '200.00',
    durationSec: 3600,
    marksCorrect: '2.00',
    marksWrong: '0.5000000000',
    isFree: true,
  },
  {
    examSlug: 'ssc-cgl',
    slug: 'ssc-cgl-2025-09-12-shift-1-hi',
    setSlug: '2025-09-12-shift-1-hi',
    kind: 'pyq_shift',
    titleEn: 'SSC CGL Tier 1 (12 Sep 2025, Shift 1) - Hindi',
    titleHi: 'एसएससी सीजीएल टियर 1 (12 सितंबर 2025, शिफ्ट 1) - हिन्दी',
    totalQuestions: 100,
    totalMarks: '200.00',
    durationSec: 3600,
    marksCorrect: '2.00',
    marksWrong: '0.5000000000',
    isFree: true,
  },
];

const catalogMock = vi.hoisted(() => ({
  tests: [] as CatalogTest[],
}));

vi.mock('server-only', () => ({}));
vi.mock('@/server/catalog', () => ({
  getChapterDirectories: async () => [],
  getExamPublishedCounts: async () => ({}),
  getExam: async () => ({
    exam: { nameEn: 'SSC CGL', nameHi: 'एसएससी सीजीएल' },
    sections: [
      { id: 'a', nameEn: 'General Intelligence & Reasoning', nameHi: 'सामान्य बुद्धि', questionCount: 25 },
      { id: 'b', nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता', questionCount: 25 },
      { id: 'c', nameEn: 'Quantitative Aptitude', nameHi: 'मात्रात्मक योग्यता', questionCount: 25 },
      { id: 'd', nameEn: 'English Comprehension', nameHi: 'अंग्रेज़ी समझ', questionCount: 25 },
    ],
    tests: catalogMock.tests,
  }),
}));

it('renders SSC CGL shifts in grouped mode with direct paper links and no NTPC labels', () => {
  const html = renderToStaticMarkup(createElement(Explorer, { tests: shiftTests, examName: 'SSC CGL' }));
  expect(html).toContain('SSC CGL Shift-Wise Previous Year Papers');
  expect(html).toContain('href="/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=en"');
  expect(html).toContain('href="/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=hi"');
  expect(html).toContain('href="/ssc-cgl/pyq/2025-09-12-shift-1/attempt/?lang=en"');
  expect(html).toContain('href="/ssc-cgl/pyq/2025-09-12-shift-1/attempt/?lang=hi"');
  expect(html).toContain('2 / 2 shifts');
  expect(html).toContain('12 Sep 2025 • Shift 1');
  expect(html).toContain('13 Sep 2025 • Shift 2');
  expect(html).not.toContain('role="tablist"');
  expect(html).not.toContain('Graduate 2026');
  expect(html).not.toContain('Undergraduate 2025');
  expect(html).not.toContain('RRB NTPC');
  expect(html).not.toContain('All (4)');
});

it('keeps same-length shifts on different dates or shift numbers in separate groups', () => {
  const sameLengthShifts = shiftTests.map((test) => ({
    ...test,
    totalQuestions: 100,
    totalMarks: '200.00',
  }));
  const html = renderToStaticMarkup(
    createElement(Explorer, { tests: sameLengthShifts, examName: 'SSC CGL' }),
  );
  expect(html).toContain('2 / 2 shifts');
  expect(html).toContain('12 Sep 2025 • Shift 1');
  expect(html).toContain('13 Sep 2025 • Shift 2');
  expect(html).toContain('href="/ssc-cgl/pyq/2025-09-12-shift-1/attempt/?lang=en"');
  expect(html).toContain('href="/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=en"');
});

it('shows the SSC CGL hub with real shift counts and hides empty RRB NTPC placeholder sections', async () => {
  catalogMock.tests = shiftTests;
  const html = renderToStaticMarkup(await ExamPage({ slug: 'ssc-cgl', view: 'hub' }));
  expect(html).toContain('Shift-Wise PYQs (2 shifts');
  expect(html).toContain('4 papers');
  expect(html).toContain('href="/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=en"');
  expect(html).toContain('href="/ssc-cgl/pyq/"');
  expect(html).toContain('SSC CGL Free Mock Tests &amp; PYQs');
  expect(html).not.toContain('Practice live RRB NTPC papers');
  expect(html).not.toContain('Coming Soon');
  expect(html).not.toContain('No tests published yet.');
  expect(html).not.toContain('Full Mocks (');
});

it('shows the SSC CGL mock-test view without NTPC placeholders and points to live PYQs', async () => {
  catalogMock.tests = shiftTests;
  const html = renderToStaticMarkup(await ExamPage({ slug: 'ssc-cgl', view: 'mock' }));
  expect(html).toContain('href="/ssc-cgl/pyq/"');
  expect(html).toContain('Practice Live SSC CGL PYQs');
  expect(html).not.toContain('Coming Soon');
  expect(html).not.toContain('No tests published yet.');
  expect(html).not.toContain('Live RRB NTPC');
  expect(html).not.toContain('Practice Live RRB NTPC Papers');
});

it('renders the SSC CGL PYQ listing without an empty subject-wise section', async () => {
  catalogMock.tests = shiftTests;
  const html = renderToStaticMarkup(await ExamPage({ slug: 'ssc-cgl', view: 'pyq' }));
  expect(html).toContain('Shift-Wise PYQs (2 shifts');
  expect(html).toContain('4 papers');
  expect(html).toContain('href="/ssc-cgl/pyq/2025-09-12-shift-1/attempt/?lang=en"');
  expect(html).not.toContain('Subject-Wise PYQs');
  expect(html).not.toContain('RRB NTPC Shift-Wise');
  expect(html).not.toContain('RRB NTPC Previous Year Question Papers');
});
