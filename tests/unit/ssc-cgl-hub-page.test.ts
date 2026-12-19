import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CatalogTest } from '@/server/catalog';
import type { PaperPayload } from '@/types/domain';
import { loadSscCglHubData } from '@/server/ssc-cgl-hub';
import {
  buildSscCglAttemptMetadata,
  buildSscCglDetailMetadata,
  buildSscCglHubMetadata,
  buildSscCglListMetadata,
  SscCglAttemptPageView,
  SscCglDetailPageView,
  SscCglHubPageView,
  SscCglListPageView,
} from '@/server/ssc-cgl-pages';

const catalogMock = vi.hoisted(() => ({
  tests: [] as CatalogTest[],
  calls: 0,
}));

const papersMock = vi.hoisted(() => ({
  bySlug: {} as Record<string, PaperPayload | null>,
}));

const navMock = vi.hoisted(() => ({
  redirects: [] as string[],
}));

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  permanentRedirect: (url: string) => {
    navMock.redirects.push(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  useRouter: () => ({ push: () => {} }),
}));
vi.mock('@/components/cbt/CbtPageClient', () => ({
  CbtPageClient: (props: {
    examSlug: string;
    publicHubSlug?: string;
    testSlug: string;
    alternateTestSlug?: string | null;
    initialLang?: string;
  }) =>
    createElement('div', {
      'data-cbt-exam': props.examSlug,
      'data-cbt-hub': props.publicHubSlug ?? '',
      'data-cbt-test': props.testSlug,
      'data-cbt-alt': props.alternateTestSlug ?? '',
      'data-cbt-lang': props.initialLang ?? '',
    }),
}));
vi.mock('@/server/public-paper-cache', () => ({
  readPublicPaper: async (slug: string) => papersMock.bySlug[slug] ?? null,
}));
vi.mock('@/server/papers', () => ({
  getCachedPaperBySlug: async (slug: string) => papersMock.bySlug[slug] ?? null,
}));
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
  titleEn = 'SSC CGL Tier 1 2025 (13 September 2025, Shift 2) - English',
  titleHi = 'एसएससी सीजीएल टियर 1 2025 (13 सितंबर 2025, शिफ्ट 2) - अंग्रेज़ी',
): CatalogTest {
  return {
    examSlug: 'ssc-cgl',
    slug,
    setSlug,
    kind: 'pyq_shift',
    titleEn,
    titleHi,
    totalQuestions,
    totalMarks,
    durationSec: 3600,
    marksCorrect: '2.00',
    marksWrong: '0.5000000000',
    isFree: true,
  };
}

const shiftTests: CatalogTest[] = [
  makeTest(
    'ssc-cgl-2025-09-13-shift-2-en',
    '2025-09-13-shift-2-en',
    96,
    '192.00',
  ),
  makeTest(
    'ssc-cgl-2025-09-13-shift-2-hi',
    '2025-09-13-shift-2-hi',
    96,
    '192.00',
    'SSC CGL Tier 1 2025 (13 September 2025, Shift 2) - Hindi',
    'एसएससी सीजीएल टियर 1 2025 (13 सितंबर 2025, शिफ्ट 2) - हिन्दी',
  ),
  makeTest('ssc-cgl-2025-09-12-shift-1-en', '2025-09-12-shift-1-en'),
  makeTest('ssc-cgl-2025-09-12-shift-1-hi', '2025-09-12-shift-1-hi'),
  makeTest(
    'ssc-cgl-2025-10-14-shift-2-en',
    '2025-10-14-shift-2-en',
    94,
    '188.00',
    'SSC CGL Tier 1 2025 (14 October 2025, Shift 2) - English',
    'एसएससी सीजीएल टियर 1 2025 (14 अक्टूबर 2025, शिफ्ट 2) - अंग्रेज़ी',
  ),
];

function makePaper(slug: string, language: 'en' | 'hi'): PaperPayload {
  return {
    test: {
      slug,
      setSlug: slug.replace(/^ssc-cgl-/, ''),
      examSlug: 'ssc-cgl',
      language,
      examNameEn: 'SSC CGL',
      examNameHi: 'एसएससी सीजीएल',
      titleEn: 'SSC CGL Tier 1 2025 (13 September 2025, Shift 2) - English',
      titleHi: 'एसएससी सीजीएल टियर 1 2025 (13 सितंबर 2025, शिफ्ट 2) - अंग्रेज़ी',
      kind: 'pyq_shift',
      durationSec: 3600,
      totalQuestions: 4,
      totalMarks: 8,
      marksCorrect: 2,
      marksWrong: 0.5,
      cutoff: null,
      youtubeUrl: null,
      sourceLabel: null,
      startsAt: null,
    },
    sections: [
      {
        code: 'A',
        subjectKey: 'reasoning',
        nameEn: 'General Intelligence & Reasoning',
        nameHi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति',
        topicsEn: '',
        topicsHi: '',
        questionCount: 1,
        sortOrder: 1,
      },
      {
        code: 'B',
        subjectKey: 'gk',
        nameEn: 'General Awareness',
        nameHi: 'सामान्य जागरूकता',
        topicsEn: '',
        topicsHi: '',
        questionCount: 1,
        sortOrder: 2,
      },
      {
        code: 'C',
        subjectKey: 'maths',
        nameEn: 'Quantitative Aptitude',
        nameHi: 'मात्रात्मक योग्यता',
        topicsEn: '',
        topicsHi: '',
        questionCount: 1,
        sortOrder: 3,
      },
      {
        code: 'D',
        subjectKey: 'english',
        nameEn: 'English Comprehension',
        nameHi: 'अंग्रेज़ी समझ',
        topicsEn: '',
        topicsHi: '',
        questionCount: 1,
        sortOrder: 4,
      },
    ],
    questions: [
      {
        id: 'q1',
        externalId: 'q1',
        sectionCode: 'A',
        textEn: 'PUBLIC_PREVIEW_MARKER reasoning question',
        textHi: 'PUBLIC_PREVIEW_MARKER तर्क प्रश्न',
        optionsEn: ['Option A', 'Option B', 'Option C', 'Option D'],
        optionsHi: ['विकल्प A', 'विकल्प B', 'विकल्प C', 'विकल्प D'],
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        topic: { nameEn: 'Series', nameHi: 'श्रृंखला' },
      },
      {
        id: 'q2',
        externalId: 'q2',
        sectionCode: 'B',
        textEn: 'GK question',
        textHi: 'सामान्य जागरूकता प्रश्न',
        optionsEn: ['Option A', 'Option B', 'Option C', 'Option D'],
        optionsHi: null,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        topic: { nameEn: 'Polity', nameHi: 'राजनीति' },
      },
      {
        id: 'q3',
        externalId: 'q3',
        sectionCode: 'C',
        textEn: 'Maths question',
        textHi: 'गणित प्रश्न',
        optionsEn: ['Option A', 'Option B', 'Option C', 'Option D'],
        optionsHi: null,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        topic: { nameEn: 'Percentages', nameHi: 'प्रतिशत' },
      },
      {
        id: 'q4',
        externalId: 'q4',
        sectionCode: 'D',
        textEn: 'English question',
        textHi: 'अंग्रेज़ी प्रश्न',
        optionsEn: ['Option A', 'Option B', 'Option C', 'Option D'],
        optionsHi: null,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        partDVariant: null,
        topic: { nameEn: 'Grammar', nameHi: 'व्याकरण' },
      },
    ],
  };
}

beforeEach(() => {
  catalogMock.tests = shiftTests;
  catalogMock.calls = 0;
  navMock.redirects = [];
  papersMock.bySlug = {
    'ssc-cgl-2025-09-13-shift-2-en': makePaper('ssc-cgl-2025-09-13-shift-2-en', 'en'),
    'ssc-cgl-2025-09-13-shift-2-hi': makePaper('ssc-cgl-2025-09-13-shift-2-hi', 'hi'),
  };
});

describe('loadSscCglHubData', () => {
  it('maps live sections to max marks using the exam marking rule', async () => {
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
    expect(html).toMatch(/href="\/ssc-cgl\/pyq\/2025-09-13-shift-2\/?"/);
    expect(html).toMatch(
      /href="\/ssc-cgl\/pyq\/2025-09-13-shift-2\/attempt\/?\?lang=en&amp;start=1"/,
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

describe('SSC CGL PYQ listing', () => {
  it('builds indexable list metadata on the canonical /ssc-cgl/pyq/ path', async () => {
    const metadata = await buildSscCglListMetadata();
    expect(metadata.alternates?.canonical).toBe('/ssc-cgl/pyq/');
    expect(String(metadata.title)).toContain('SSC CGL Tier 1 2025');
    expect(metadata.robots).toBeUndefined();
  });

  it('marks an empty SSC CGL PYQ listing noindex', async () => {
    catalogMock.tests = [];
    const metadata = await buildSscCglListMetadata();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('renders the dedicated listing with filters, canonical links, and pagination', async () => {
    const html = renderToStaticMarkup(await SscCglListPageView());

    expect(html).toContain('application/ld+json');
    expect(html).toContain('"@type":"CollectionPage"');
    expect(html).toContain('Previous Year Questions (PYQs)');
    expect(html).toContain('Showing 1–3 of 3 PYQs');
    expect(html).toContain('grad-pyq-row');
    expect(html).toContain('data-paper-slug="2025-09-13-shift-2"');
    expect(html).toMatch(/href="\/ssc-cgl\/pyq\/2025-09-13-shift-2\/?"/);
    expect(html).toMatch(
      /href="\/ssc-cgl\/pyq\/2025-09-13-shift-2\/attempt\/?\?lang=en&amp;start=1"/,
    );
    expect(html).toContain('Partial');
    expect(html).toContain('13 Sep 2025');
    expect(html).not.toContain('/ssc-cgl/chapter/');
    expect(html).not.toContain('RRB NTPC');
  });
});

describe('SSC CGL paper detail', () => {
  it('builds canonical indexable detail metadata and noindex for unknown slugs', async () => {
    const metadata = await buildSscCglDetailMetadata('2025-09-13-shift-2');
    expect(metadata.alternates?.canonical).toBe('/ssc-cgl/pyq/2025-09-13-shift-2/');
    expect(String(metadata.title)).toContain('13 September 2025');
    expect(metadata.robots).toBeUndefined();

    const legacy = await buildSscCglDetailMetadata('2025-09-13-shift-2-en');
    expect(legacy.alternates?.canonical).toBe('/ssc-cgl/pyq/2025-09-13-shift-2/');

    const missing = await buildSscCglDetailMetadata('2025-09-13-shift-9');
    expect(missing.robots).toEqual({ index: false, follow: false });
  });

  it('renders the blueprint, section pattern, public question preview, and related shifts', async () => {
    const html = renderToStaticMarkup(
      await SscCglDetailPageView({ slug: '2025-09-13-shift-2' }),
    );

    expect(html).toContain('application/ld+json');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('SSC CGL Tier 1 2025');
    expect(html).toContain('13 September 2025');
    expect(html).toContain('General Intelligence &amp; Reasoning');
    expect(html).toContain('PUBLIC_PREVIEW_MARKER');
    expect(html).toContain('Option A');
    expect(html).toMatch(
      /href="\/ssc-cgl\/pyq\/2025-09-13-shift-2\/attempt\/?\?lang=en&amp;start=1"/,
    );
    expect(html).toMatch(/href="\/ssc-cgl\/pyq\/2025-09-12-shift-1\/?"/);
    expect(html).not.toContain('correct_index');
    expect(html).not.toContain('"explanation"');
    expect(html).not.toContain('/ssc-cgl/chapter/');
    expect(html).not.toContain('RRB NTPC');
    expect(html).not.toContain('Coming Soon');
  });

  it('permanently redirects legacy language-suffixed detail slugs to the canonical base slug', async () => {
    await expect(
      SscCglDetailPageView({ slug: '2025-09-13-shift-2-en' }),
    ).rejects.toThrow('NEXT_REDIRECT:/ssc-cgl/pyq/2025-09-13-shift-2/');
    expect(navMock.redirects).toEqual(['/ssc-cgl/pyq/2025-09-13-shift-2/']);
  });

  it('returns notFound for unknown detail slugs', async () => {
    await expect(SscCglDetailPageView({ slug: '2025-09-13-shift-9' })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    );
  });
});

describe('SSC CGL paper attempt', () => {
  it('builds noindex attempt metadata with the resolved language', async () => {
    const en = await buildSscCglAttemptMetadata('2025-09-13-shift-2', 'en');
    expect(en.alternates?.canonical).toBe(
      '/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=en',
    );
    expect(en.robots).toEqual({ index: false, follow: false });

    const hi = await buildSscCglAttemptMetadata('2025-09-13-shift-2', 'hi');
    expect(hi.alternates?.canonical).toBe(
      '/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=hi',
    );
    expect(String(hi.title)).toContain('13 सितंबर 2025');
  });

  it('renders the runner with the resolved language and alternate test slug', async () => {
    const html = renderToStaticMarkup(
      await SscCglAttemptPageView({ slug: '2025-09-13-shift-2', queryLang: 'hi' }),
    );
    expect(html).toContain('data-cbt-exam="ssc-cgl"');
    expect(html).toContain('data-cbt-hub="ssc-cgl"');
    expect(html).toContain('data-cbt-test="ssc-cgl-2025-09-13-shift-2-hi"');
    expect(html).toContain('data-cbt-alt="ssc-cgl-2025-09-13-shift-2-en"');
    expect(html).toContain('data-cbt-lang="hi"');
    expect(html).toContain("document.documentElement.lang='hi';");
  });

  it('redirects legacy language-suffixed attempt slugs to the canonical /attempt/ URL', async () => {
    await expect(
      SscCglAttemptPageView({ slug: '2025-09-13-shift-2-hi', queryLang: null }),
    ).rejects.toThrow(
      'NEXT_REDIRECT:/ssc-cgl/pyq/2025-09-13-shift-2/attempt/?lang=hi',
    );
  });

  it('falls back to the available language for single-language shifts', async () => {
    const html = renderToStaticMarkup(
      await SscCglAttemptPageView({ slug: '2025-10-14-shift-2', queryLang: 'hi' }),
    );
    expect(html).toContain('data-cbt-test="ssc-cgl-2025-10-14-shift-2-en"');
    expect(html).toContain('data-cbt-alt=""');
    expect(html).toContain('data-cbt-lang="en"');
  });

  it('returns notFound for an unknown attempt slug', async () => {
    await expect(
      SscCglAttemptPageView({ slug: '2025-09-13-shift-9', queryLang: 'en' }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('keeps ISR SSC CGL detail and attempt routes free of searchParams (Workers DYNAMIC_SERVER_USAGE guard)', () => {
    for (const rel of [
      'src/app/ssc-cgl/pyq/[slug]/page.tsx',
      'src/app/ssc-cgl/pyq/[slug]/attempt/page.tsx',
      'src/server/ssc-cgl-pages.tsx',
    ]) {
      const source = readFileSync(path.join(process.cwd(), rel), 'utf8');
      expect(source, rel).not.toContain('searchParams');
    }
  });
});
