import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { CatalogTest } from '@/server/catalog';
import { loadSscCglHubData } from '@/server/ssc-cgl-hub';
import { buildSscCglHubMetadata, SscCglHubPageView } from '@/server/ssc-cgl-pages';

const catalogMock = vi.hoisted(() => ({
  tests: [] as CatalogTest[],
  calls: 0,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/server/catalog', () => ({
  getExam: async () => {
    catalogMock.calls += 1;
    return {
      exam: {
        nameEn: 'SSC CGL',
        nameHi: 'एसएससी सीजीएल',
        defaultMarksCorrect: '2.00',
        defaultMarksWrong: '0.50',
        defaultDurationSec: 3600,
      },
      sections: [
        {
          id: 'a',
          code: 'A',
          subjectKey: 'reasoning',
          nameEn: 'General Intelligence & Reasoning',
          nameHi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति',
          questionCount: 25,
          sortOrder: 0,
        },
        {
          id: 'b',
          code: 'B',
          subjectKey: 'gk',
          nameEn: 'General Awareness',
          nameHi: 'सामान्य जागरूकता',
          questionCount: 25,
          sortOrder: 1,
        },
        {
          id: 'c',
          code: 'C',
          subjectKey: 'maths',
          nameEn: 'Quantitative Aptitude',
          nameHi: 'मात्रात्मक योग्यता',
          questionCount: 25,
          sortOrder: 2,
        },
        {
          id: 'd',
          code: 'D',
          subjectKey: 'english',
          nameEn: 'English Comprehension',
          nameHi: 'अंग्रेज़ी समझ',
          questionCount: 25,
          sortOrder: 3,
        },
      ],
      tests: catalogMock.tests,
    };
  },
}));

function makeTest(
  slug: string,
  setSlug: string,
  totalQuestions = 100,
  totalMarks = '200.00',
): CatalogTest {
  return {
    examSlug: 'ssc-cgl',
    slug,
    setSlug,
    kind: 'pyq_shift',
    titleEn: 'SSC CGL Tier 1',
    titleHi: 'एसएससी सीजीएल टियर 1',
    totalQuestions,
    totalMarks,
    durationSec: 3600,
    marksCorrect: '2.00',
    marksWrong: '0.5000000000',
    isFree: true,
  };
}

const shiftTests: CatalogTest[] = [
  makeTest('ssc-cgl-2025-09-13-shift-2-en', '2025-09-13-shift-2-en', 96, '192.00'),
  makeTest('ssc-cgl-2025-09-13-shift-2-hi', '2025-09-13-shift-2-hi', 96, '192.00'),
  makeTest('ssc-cgl-2025-09-12-shift-1-en', '2025-09-12-shift-1-en'),
  makeTest('ssc-cgl-2025-09-12-shift-1-hi', '2025-09-12-shift-1-hi'),
  makeTest('ssc-cgl-2025-10-14-shift-2-en', '2025-10-14-shift-2-en', 94, '188.00'),
];

describe('loadSscCglHubData', () => {
  it('maps live sections to max marks using the exam marking rule', async () => {
    catalogMock.tests = shiftTests;
    catalogMock.calls = 0;
    const data = await loadSscCglHubData();
    expect(catalogMock.calls).toBe(1);
    expect(data.shifts).toHaveLength(3);
    expect(data.sections).toHaveLength(4);
    expect(data.sections.every((section) => section.maxMarks === 50)).toBe(true);
    expect(data.sections.map((section) => section.code)).toEqual(['A', 'B', 'C', 'D']);
  });
});

describe('buildSscCglHubMetadata', () => {
  it('sets the canonical /ssc-cgl/ path and an indexable SSC CGL title', () => {
    const metadata = buildSscCglHubMetadata();
    expect(metadata.alternates?.canonical).toBe('/ssc-cgl/');
    expect(String(metadata.title)).toContain('SSC CGL Tier 1 2025');
    expect(metadata.robots).toBeUndefined();
  });
});

describe('SscCglHubPageView', () => {
  it('renders the dedicated SSC CGL hub with JSON-LD and real shift links only', async () => {
    catalogMock.tests = shiftTests;
    const html = renderToStaticMarkup(await SscCglHubPageView());

    expect(html).toContain('application/ld+json');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('"@type":"WebPage"');
    expect(html).toContain('SSC CGL Tier 1 2025');
    expect(html).toContain('id="practice-papers"');
    expect(html).toContain('id="exam-overview"');
    expect(html).toContain('id="exam-pattern"');
    expect(html).toContain('id="syllabus"');
    expect(html).toContain('id="selection-process"');
    expect(html).toContain('id="preparation-strategy"');
    expect(html).toContain('id="faqs"');

    // next/link strips trailing slashes in the vitest environment (no Next runtime
    // env); production injects trailingSlash=true. Accept either form here and
    // verify the live trailing-slash URLs in Playwright.
    expect(html).toMatch(/href="\/ssc-cgl\/pyq\/2025-09-13-shift-2-en\/?"/);
    expect(html).toMatch(
      /href="\/ssc-cgl\/pyq\/2025-09-13-shift-2-en\/?\?lang=en&amp;start=1"/,
    );
    expect(html).toMatch(/href="\/ssc-cgl\/pyq\/?"/);
    expect(html).toMatch(/href="\/ssc-cgl\/mock-test\/?"/);
    expect(html).toMatch(/href="\/revision\/?"/);
    expect(html).toMatch(/href="\/typing-tool\/?"/);

    // Shared site header/footer links to every exam hub (including RRB NTPC), so
    // scope the "no NTPC copy" guard to the hub's own <main> content.
    const mainMatch = html.match(/<main class="grad-main">([\s\S]*)<\/main>/);
    expect(mainMatch).not.toBeNull();
    const mainHtml = mainMatch?.[1] ?? '';

    expect(mainHtml).not.toContain('/ssc-cgl/chapter/');
    expect(mainHtml).not.toContain('RRB NTPC');
    expect(mainHtml).not.toContain('Coming Soon');
    expect(mainHtml).toContain('href="https://ssc.gov.in/"');
    expect(mainHtml).toContain('100');
    expect(mainHtml).toContain('200');
    expect(mainHtml).toContain('60');
  });
});
