import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CatalogTest } from '@/server/catalog';
import type { PaperPayload } from '@/types/domain';
import { loadSscGdHubData } from '@/server/ssc-gd-hub';
import {
  buildSscGdAttemptMetadata,
  buildSscGdDetailMetadata,
  buildSscGdHubMetadata,
  buildSscGdListMetadata,
  SscGdAttemptPageView,
  SscGdDetailPageView,
  SscGdHubPageView,
  SscGdListPageView,
} from '@/server/ssc-gd-pages';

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
        nameEn: 'SSC GD Constable',
        nameHi: 'SSC GD कांस्टेबल',
        defaultMarksCorrect: '2.00',
        defaultMarksWrong: '0.25',
        defaultDurationSec: 3600,
      },
      sections: [
        { id: 'a', code: 'A', subjectKey: 'reasoning', nameEn: 'General Intelligence & Reasoning', nameHi: 'सामान्य बुद्धिमत्ता और तर्कशक्ति', questionCount: 20, sortOrder: 0 },
        { id: 'b', code: 'B', subjectKey: 'gk', nameEn: 'General Knowledge & General Awareness', nameHi: 'सामान्य ज्ञान और सामान्य जागरूकता', questionCount: 20, sortOrder: 1 },
        { id: 'c', code: 'C', subjectKey: 'maths', nameEn: 'Elementary Mathematics', nameHi: 'प्रारंभिक गणित', questionCount: 20, sortOrder: 2 },
        { id: 'd', code: 'D', subjectKey: 'english', nameEn: 'English / Hindi', nameHi: 'अंग्रेज़ी / हिंदी', questionCount: 20, sortOrder: 3 },
      ],
      tests: catalogMock.tests,
    };
  },
}));

function makeTest(
  slug: string,
  totalQuestions: number,
  durationSec: number,
  totalMarks: string,
): CatalogTest {
  return {
    examSlug: 'ssc-gd',
    slug,
    setSlug: slug.replace(/^ssc-gd-/, ''),
    kind: 'pyq_shift',
    titleEn: `SSC GD Constable 2026 (${slug})`,
    titleHi: `SSC GD कांस्टेबल 2026 (${slug})`,
    totalQuestions,
    totalMarks,
    durationSec,
    marksCorrect: '2.00',
    marksWrong: '0.2500000000',
    isFree: true,
  };
}

const shiftTests: CatalogTest[] = [
  makeTest('ssc-gd-2026-04-27-shift-2-en', 60, 2700, '120.00'),
  makeTest('ssc-gd-2026-04-27-shift-2-hi', 80, 3600, '160.00'),
  makeTest('ssc-gd-2026-04-29-shift-2-en', 80, 3600, '160.00'),
  makeTest('ssc-gd-2026-04-29-shift-2-hi', 60, 2700, '120.00'),
  makeTest('ssc-gd-2026-05-10-shift-1-en', 80, 3600, '160.00'),
];

function makePaper(slug: string, language: 'en' | 'hi', count: number): PaperPayload {
  return {
    test: {
      slug,
      setSlug: slug.replace(/^ssc-gd-/, ''),
      examSlug: 'ssc-gd',
      language,
      examNameEn: 'SSC GD Constable',
      examNameHi: 'SSC GD कांस्टेबल',
      titleEn: `SSC GD ${slug}`,
      titleHi: `SSC GD ${slug}`,
      kind: 'pyq_shift',
      durationSec: count === 80 ? 3600 : 2700,
      totalQuestions: count,
      totalMarks: count * 2,
      marksCorrect: 2,
      marksWrong: 0.25,
      cutoff: null,
      youtubeUrl: null,
      sourceLabel: null,
      startsAt: null,
    },
    sections: [
      { code: 'A', subjectKey: 'reasoning', nameEn: 'General Intelligence & Reasoning', nameHi: 'सामान्य बुद्धिमत्ता और तर्कशक्ति', topicsEn: '', topicsHi: '', questionCount: 20, sortOrder: 0 },
      { code: 'B', subjectKey: 'gk', nameEn: 'General Knowledge & General Awareness', nameHi: 'सामान्य ज्ञान और सामान्य जागरूकता', topicsEn: '', topicsHi: '', questionCount: 20, sortOrder: 1 },
      { code: 'C', subjectKey: 'maths', nameEn: 'Elementary Mathematics', nameHi: 'प्रारंभिक गणित', topicsEn: '', topicsHi: '', questionCount: 20, sortOrder: 2 },
      ...(count === 80
        ? [{ code: 'D', subjectKey: (language === 'hi' ? 'hindi' : 'english') as 'hindi' | 'english', nameEn: 'English / Hindi', nameHi: 'अंग्रेज़ी / हिंदी', topicsEn: '', topicsHi: '', questionCount: 20, sortOrder: 3 }]
        : []),
    ],
    questions: [
      {
        id: 'q1',
        externalId: `${slug}-q001`,
        sectionCode: 'A',
        textEn: language === 'en' ? 'PUBLIC_GD_PREVIEW_MARKER reasoning' : null,
        textHi: language === 'hi' ? 'PUBLIC_GD_PREVIEW_MARKER तर्क' : null,
        optionsEn: language === 'en' ? ['Opt A', 'Opt B', 'Opt C', 'Opt D'] : null,
        optionsHi: language === 'hi' ? ['विकल्प A', 'विकल्प B', 'विकल्प C', 'विकल्प D'] : null,
        passageEn: null,
        passageHi: null,
        imageUrl: '/images/ssc-gd-2026-04-27-shift-2/ssc-gd-2026-04-27-shift-2-q016.webp',
        partDVariant: null,
        topic: { nameEn: 'Figure Series', nameHi: 'आकृति श्रृंखला' },
      },
    ],
  };
}

beforeEach(() => {
  catalogMock.tests = shiftTests;
  catalogMock.calls = 0;
  navMock.redirects = [];
  papersMock.bySlug = {
    'ssc-gd-2026-04-27-shift-2-en': makePaper('ssc-gd-2026-04-27-shift-2-en', 'en', 60),
    'ssc-gd-2026-04-27-shift-2-hi': makePaper('ssc-gd-2026-04-27-shift-2-hi', 'hi', 80),
  };
});

describe('loadSscGdHubData', () => {
  it('maps live sections to 40 max marks each (20 × 2) in one catalog read', async () => {
    const data = await loadSscGdHubData();
    expect(catalogMock.calls).toBe(1);
    expect(data.shifts).toHaveLength(3);
    expect(data.sections).toHaveLength(4);
    expect(data.sections.every((s) => s.maxMarks === 40)).toBe(true);
  });
});

describe('SscGdHubPageView', () => {
  it('renders dedicated hub with JSON-LD, 60Q/80Q badges, Part D tabs, and zero chapter/NTPC leaks', async () => {
    const metadata = buildSscGdHubMetadata();
    expect(metadata.alternates?.canonical).toBe('/ssc-gd/');
    expect(metadata.robots).toBeUndefined();

    const html = renderToStaticMarkup(await SscGdHubPageView());
    expect(html).toContain('application/ld+json');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('"@type":"WebPage"');
    expect(html).toContain('SSC GD Constable 2026');
    expect(html).toContain('EN 80 Qs (2)');
    expect(html).toContain('HI 80 Qs (1)');
    expect(html).toContain('Both 80 Qs (0)');
    expect(html).toMatch(/href="\/ssc-gd\/pyq\/2026-04-27-shift-2\/?"/);
    expect(html).toMatch(/href="\/ssc-gd\/pyq\/2026-04-27-shift-2\/attempt\/?\?lang=en&amp;start=1"/);

    const mainMatch = html.match(/<main class="grad-main">([\s\S]*)<\/main>/);
    expect(mainMatch).not.toBeNull();
    const mainHtml = mainMatch?.[1] ?? '';
    expect(mainHtml).not.toContain('/ssc-gd/chapter/');
    expect(mainHtml).not.toContain('RRB NTPC');
    expect(mainHtml).not.toContain('Coming Soon');
    expect(mainHtml).toContain('href="https://ssc.gov.in/"');
  });
});

describe('SSC GD PYQ listing & detail', () => {
  it('builds list metadata and marks empty listing noindex', async () => {
    const meta = await buildSscGdListMetadata();
    expect(meta.alternates?.canonical).toBe('/ssc-gd/pyq/');
    expect(meta.robots).toBeUndefined();

    catalogMock.tests = [];
    const empty = await buildSscGdListMetadata();
    expect(empty.robots).toEqual({ index: false, follow: false });
  });

  it('renders listing with asymmetric 60Q/80Q badges and canonical links', async () => {
    const html = renderToStaticMarkup(await SscGdListPageView());
    expect(html).toContain('"@type":"CollectionPage"');
    expect(html).toContain('Showing 1–3 of 3 PYQs');
    expect(html).toContain('3 Sections (60 Q)');
    expect(html).toContain('Part D: English (20 Q)');
    expect(html).toContain('data-paper-slug="2026-04-27-shift-2"');
  });

  it('renders detail page with per-language 60Q/45m and 80Q/60m launch CTAs and .webp preview without leaks', async () => {
    const meta = await buildSscGdDetailMetadata('2026-04-27-shift-2');
    expect(meta.alternates?.canonical).toBe('/ssc-gd/pyq/2026-04-27-shift-2/');
    expect(meta.robots).toBeUndefined();

    const missing = await buildSscGdDetailMetadata('2026-04-27-shift-9');
    expect(missing.robots).toEqual({ index: false, follow: false });

    const html = renderToStaticMarkup(await SscGdDetailPageView({ slug: '2026-04-27-shift-2' }));
    expect(html).toContain('PUBLIC_GD_PREVIEW_MARKER');
    expect(html).toContain('ssc-gd-2026-04-27-shift-2-q016.webp');
    expect(html).toContain('Attempt in English (60 Q · 45 Min)');
    expect(html).toContain('Attempt in Hindi (80 Q · 60 Min)');
    expect(html).toContain('−0.25');
    expect(html).not.toContain('correct_index');
    expect(html).not.toContain('"explanation"');
    expect(html).not.toContain('/ssc-gd/chapter/');
  });

  it('permanently redirects language-suffixed detail slugs and 404s unknown slugs', async () => {
    await expect(SscGdDetailPageView({ slug: '2026-04-27-shift-2-hi' })).rejects.toThrow(
      'NEXT_REDIRECT:/ssc-gd/pyq/2026-04-27-shift-2/',
    );
    await expect(SscGdDetailPageView({ slug: '2026-04-27-shift-9' })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    );
  });
});

describe('SSC GD paper attempt & ISR safety', () => {
  it('builds noindex attempt metadata and wires alternateTestSlug', async () => {
    const meta = await buildSscGdAttemptMetadata('2026-04-27-shift-2', 'hi');
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(meta.alternates?.canonical).toBe('/ssc-gd/pyq/2026-04-27-shift-2/attempt/?lang=hi');

    const html = renderToStaticMarkup(
      await SscGdAttemptPageView({ slug: '2026-04-27-shift-2', queryLang: 'hi' }),
    );
    expect(html).toContain('data-cbt-exam="ssc-gd"');
    expect(html).toContain('data-cbt-hub="ssc-gd"');
    expect(html).toContain('data-cbt-test="ssc-gd-2026-04-27-shift-2-hi"');
    expect(html).toContain('data-cbt-alt="ssc-gd-2026-04-27-shift-2-en"');
    expect(html).toContain('data-cbt-lang="hi"');
    expect(html).toContain("document.documentElement.lang='hi';");
  });

  it('falls back cleanly for single-language shifts and redirects suffixed attempt slugs', async () => {
    const html = renderToStaticMarkup(
      await SscGdAttemptPageView({ slug: '2026-05-10-shift-1', queryLang: 'hi' }),
    );
    expect(html).toContain('data-cbt-test="ssc-gd-2026-05-10-shift-1-en"');
    expect(html).toContain('data-cbt-alt=""');
    expect(html).toContain('data-cbt-lang="en"');

    await expect(
      SscGdAttemptPageView({ slug: '2026-04-27-shift-2-hi', queryLang: null }),
    ).rejects.toThrow('NEXT_REDIRECT:/ssc-gd/pyq/2026-04-27-shift-2/attempt/?lang=hi');
  });

  it('keeps ISR SSC GD detail and attempt routes free of searchParams (Workers DYNAMIC_SERVER_USAGE guard)', () => {
    for (const rel of [
      'src/app/ssc-gd/pyq/[slug]/page.tsx',
      'src/app/ssc-gd/pyq/[slug]/attempt/page.tsx',
      'src/server/ssc-gd-pages.tsx',
    ]) {
      const source = readFileSync(path.join(process.cwd(), rel), 'utf8');
      expect(source, rel).not.toContain('searchParams');
    }
  });
});
