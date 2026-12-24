import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DETAIL_PREVIEW_QUESTION_LIMIT,
  buildNtpcPaperPreview,
  type NtpcPaperPreview,
} from '@/lib/ntpc-graduate';
import type { CatalogTest } from '@/server/catalog';
import type { Lang, PaperPayload, PublicQuestion } from '@/types/domain';

const cacheState = vi.hoisted(() => ({
  active: false,
  map: new Map<string, unknown>(),
}));

const catalogMock = vi.hoisted(() => ({
  tests: [] as CatalogTest[],
  getExamCalls: 0,
  getChapterCalls: 0,
}));

const paperReadsMock = vi.hoisted(() => ({
  bySlug: {} as Record<string, PaperPayload | null>,
  readSlugs: [] as string[],
}));

const navMock = vi.hoisted(() => ({
  redirects: [] as string[],
}));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T): T => {
      return ((...args: Parameters<T>) => {
        if (!cacheState.active) return fn(...args);
        const key = `${fn.name}:${JSON.stringify(args)}`;
        if (cacheState.map.has(key)) return cacheState.map.get(key);
        const value = fn(...args);
        cacheState.map.set(key, value);
        return value;
      }) as T;
    },
  };
});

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

vi.mock('@/server/public-paper-cache', () => ({
  readPublicPaper: async (slug: string) => {
    paperReadsMock.readSlugs.push(slug);
    return paperReadsMock.bySlug[slug] ?? null;
  },
}));

vi.mock('@/server/papers', () => ({
  getCachedPaperBySlug: async (slug: string) => {
    paperReadsMock.readSlugs.push(slug);
    return paperReadsMock.bySlug[slug] ?? null;
  },
}));

vi.mock('@/server/catalog', () => ({
  getExam: async () => {
    catalogMock.getExamCalls += 1;
    return {
      exam: {
        nameEn: 'RRB NTPC',
        nameHi: 'आरआरबी एनटीपीसी',
        defaultMarksCorrect: '1.00',
        defaultMarksWrong: '0.3333333333',
        defaultDurationSec: 5400,
      },
      sections: [],
      tests: catalogMock.tests,
    };
  },
  getChapterDirectories: async () => {
    catalogMock.getChapterCalls += 1;
    return [];
  },
}));

import {
  GraduatePaperDetailClient,
  fetchPublicPaper,
  needsFullPaperFetch,
} from '@/components/graduate/GraduatePaperDetailClient';
import {
  loadTrackPaperDetailData,
  resolveTrackPaperDetailMeta,
} from '@/server/ntpc-graduate';
import {
  buildNtpcDetailMetadata,
  NtpcTrackDetailPageView,
} from '@/server/ntpc-pages';

function makeCatalogTest(overrides: Partial<CatalogTest> & { slug: string }): CatalogTest {
  return {
    examSlug: 'rrb-ntpc',
    setSlug: overrides.slug.replace(/^rrb-ntpc-/, ''),
    kind: 'pyq_shift',
    titleEn: 'RRB NTPC Shift 1',
    titleHi: 'आरआरबी एनटीपीसी शिफ्ट 1',
    durationSec: 5400,
    totalQuestions: 100,
    totalMarks: '100',
    marksCorrect: '1.00',
    marksWrong: '0.3333333333',
    isFree: true,
    ...overrides,
  };
}

function make100QuestionPaper(slug: string, language: Lang): PaperPayload {
  const questions: PublicQuestion[] = [];
  for (let i = 1; i <= 100; i += 1) {
    const sectionCode = i <= 30 ? 'MATH' : i <= 60 ? 'REASONING' : 'GA';
    const topic =
      sectionCode === 'MATH'
        ? { nameEn: 'Percentage, Profit & Loss', nameHi: 'प्रतिशत' }
        : sectionCode === 'REASONING'
          ? { nameEn: 'Coding-Decoding', nameHi: 'कोडिंग-डिकोडिंग' }
          : { nameEn: 'History & Freedom Struggle', nameHi: 'भारतीय स्वतंत्रता संग्राम' };

    questions.push({
      id: `q-${language}-${i}`,
      externalId: `ext-${language}-${i}`,
      sectionCode,
      textEn:
        language === 'en'
          ? `English Question ${i}: Solve this realistic RRB NTPC problem carefully for section ${sectionCode}.`
          : null,
      textHi:
        language === 'hi'
          ? `हिंदी प्रश्न ${i}: अनुभाग ${sectionCode} के लिए इस आरआरबी एनटीपीसी प्रश्न को हल करें।`
          : null,
      optionsEn: language === 'en' ? ['Option A', 'Option B', 'Option C', 'Option D'] : null,
      optionsHi: language === 'hi' ? ['विकल्प A', 'विकल्प B', 'विकल्प C', 'विकल्प D'] : null,
      passageEn: null,
      passageHi: null,
      imageUrl: null,
      partDVariant: null,
      topic,
    });
  }

  return {
    test: {
      slug,
      setSlug: slug.replace(/^rrb-ntpc-/, ''),
      examSlug: 'rrb-ntpc',
      language,
      examNameEn: 'RRB NTPC',
      examNameHi: 'आरआरबी एनटीपीसी',
      titleEn: `Paper ${slug} (EN)`,
      titleHi: `पेपर ${slug} (HI)`,
      kind: slug.includes('full-test') ? 'full' : 'pyq_shift',
      durationSec: 5400,
      totalQuestions: 100,
      totalMarks: 100,
      marksCorrect: 1,
      marksWrong: 0.3333333333,
      cutoff: null,
      youtubeUrl: null,
      sourceLabel: null,
      startsAt: null,
    },
    sections: [
      {
        code: 'MATH',
        subjectKey: 'maths',
        nameEn: 'Mathematics',
        nameHi: 'गणित',
        topicsEn: '',
        topicsHi: '',
        questionCount: 30,
        sortOrder: 1,
      },
      {
        code: 'REASONING',
        subjectKey: 'reasoning',
        nameEn: 'General Intelligence & Reasoning',
        nameHi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति',
        topicsEn: '',
        topicsHi: '',
        questionCount: 30,
        sortOrder: 2,
      },
      {
        code: 'GA',
        subjectKey: 'gk',
        nameEn: 'General Awareness',
        nameHi: 'सामान्य जागरूकता',
        topicsEn: '',
        topicsHi: '',
        questionCount: 40,
        sortOrder: 3,
      },
    ],
    questions,
  };
}

const sampleCatalog: CatalogTest[] = [
  makeCatalogTest({ slug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en' }),
  makeCatalogTest({ slug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi' }),
  makeCatalogTest({ slug: 'rrb-ntpc-graduate-2026-03-17-shift-2-hi' }), // Hindi-only shift
  makeCatalogTest({
    slug: 'rrb-ntpc-graduate-cbt-1-full-test-01-en',
    kind: 'full',
    titleEn: 'CBT 1 — Full Test 01 (English)',
    titleHi: 'CBT 1 — फुल टेस्ट 01 (अंग्रेज़ी)',
  }),
  makeCatalogTest({
    slug: 'rrb-ntpc-graduate-cbt-1-full-test-01-hi',
    kind: 'full',
    titleEn: 'CBT 1 — Full Test 01 (Hindi)',
    titleHi: 'CBT 1 — फुल टेस्ट 01 (हिंदी)',
  }),
  makeCatalogTest({
    slug: 'rrb-ntpc-graduate-cbt-1-full-test-02',
    kind: 'full',
    titleEn: 'CBT 1 — Bilingual Full Test 02',
    titleHi: 'CBT 1 — द्विभाषी फुल टेस्ट 02',
  }),
  makeCatalogTest({ slug: 'rrb-ntpc-undergraduate-2025-08-07-shift-1-en' }),
  makeCatalogTest({ slug: 'rrb-ntpc-undergraduate-2025-08-07-shift-1-hi' }),
  makeCatalogTest({
    slug: 'rrb-ntpc-undergraduate-cbt-1-full-test-01-en',
    kind: 'full',
    titleEn: 'UG CBT 1 — Full Test 01 (English)',
    titleHi: 'UG CBT 1 — फुल टेस्ट 01 (अंग्रेज़ी)',
  }),
  makeCatalogTest({
    slug: 'rrb-ntpc-undergraduate-cbt-1-full-test-01-hi',
    kind: 'full',
    titleEn: 'UG CBT 1 — Full Test 01 (Hindi)',
    titleHi: 'UG CBT 1 — फुल टेस्ट 01 (हिंदी)',
  }),
];

function extractDetailClientElement(element: ReactElement): ReactElement<Record<string, unknown>> {
  const children = (element.props as { children?: ReactElement[] }).children;
  if (!Array.isArray(children)) {
    throw new Error('Expected fragment children from NtpcTrackDetailPageView');
  }
  const clientEl = children.find((child) => child?.type === GraduatePaperDetailClient);
  if (!clientEl) {
    throw new Error('Expected GraduatePaperDetailClient in NtpcTrackDetailPageView output');
  }
  return clientEl as ReactElement<Record<string, unknown>>;
}

beforeEach(() => {
  cacheState.active = false;
  cacheState.map.clear();
  catalogMock.tests = sampleCatalog;
  catalogMock.getExamCalls = 0;
  catalogMock.getChapterCalls = 0;
  navMock.redirects = [];
  paperReadsMock.readSlugs = [];
  paperReadsMock.bySlug = {
    'rrb-ntpc-graduate-2026-03-16-shift-1-en': make100QuestionPaper(
      'rrb-ntpc-graduate-2026-03-16-shift-1-en',
      'en',
    ),
    'rrb-ntpc-graduate-2026-03-16-shift-1-hi': make100QuestionPaper(
      'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
      'hi',
    ),
    'rrb-ntpc-graduate-2026-03-17-shift-2-hi': make100QuestionPaper(
      'rrb-ntpc-graduate-2026-03-17-shift-2-hi',
      'hi',
    ),
    'rrb-ntpc-graduate-cbt-1-full-test-01-en': make100QuestionPaper(
      'rrb-ntpc-graduate-cbt-1-full-test-01-en',
      'en',
    ),
    'rrb-ntpc-graduate-cbt-1-full-test-01-hi': make100QuestionPaper(
      'rrb-ntpc-graduate-cbt-1-full-test-01-hi',
      'hi',
    ),
    'rrb-ntpc-graduate-cbt-1-full-test-02': make100QuestionPaper(
      'rrb-ntpc-graduate-cbt-1-full-test-02',
      'en',
    ),
    'rrb-ntpc-undergraduate-2025-08-07-shift-1-en': make100QuestionPaper(
      'rrb-ntpc-undergraduate-2025-08-07-shift-1-en',
      'en',
    ),
    'rrb-ntpc-undergraduate-2025-08-07-shift-1-hi': make100QuestionPaper(
      'rrb-ntpc-undergraduate-2025-08-07-shift-1-hi',
      'hi',
    ),
    'rrb-ntpc-undergraduate-cbt-1-full-test-01-en': make100QuestionPaper(
      'rrb-ntpc-undergraduate-cbt-1-full-test-01-en',
      'en',
    ),
    'rrb-ntpc-undergraduate-cbt-1-full-test-01-hi': make100QuestionPaper(
      'rrb-ntpc-undergraduate-cbt-1-full-test-01-hi',
      'hi',
    ),
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NTPC detail metadata & request-scoped caching', () => {
  const routes = [
    {
      label: 'graduate PYQ',
      track: 'graduate' as const,
      kind: 'pyq' as const,
      slug: 'cbt-1-16-march-2026-shift-1',
      canonical: '/rrb-ntpc-graduate/pyq/cbt-1-16-march-2026-shift-1/',
      expectedPaperSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
    },
    {
      label: 'graduate mock',
      track: 'graduate' as const,
      kind: 'mock' as const,
      slug: 'cbt-1-full-test-01',
      canonical: '/rrb-ntpc-graduate/mock-test/cbt-1-full-test-01/',
      expectedPaperSlug: 'rrb-ntpc-graduate-cbt-1-full-test-01-en',
    },
    {
      label: 'undergraduate PYQ',
      track: 'undergraduate' as const,
      kind: 'pyq' as const,
      slug: 'cbt-1-7-august-2025-shift-1',
      canonical: '/rrb-ntpc-undergraduate/pyq/cbt-1-7-august-2025-shift-1/',
      expectedPaperSlug: 'rrb-ntpc-undergraduate-2025-08-07-shift-1-en',
    },
    {
      label: 'undergraduate mock',
      track: 'undergraduate' as const,
      kind: 'mock' as const,
      slug: 'cbt-1-full-test-01',
      canonical: '/rrb-ntpc-undergraduate/mock-test/cbt-1-full-test-01/',
      expectedPaperSlug: 'rrb-ntpc-undergraduate-cbt-1-full-test-01-en',
    },
  ];

  it.each(routes)(
    'performs zero paper reads during metadata generation and one catalog + one paper read across metadata + page view ($label)',
    async ({ track, kind, slug, canonical, expectedPaperSlug }) => {
      cacheState.active = true;

      const metadata = await buildNtpcDetailMetadata(track, kind, slug);
      expect(metadata.alternates?.canonical).toBe(canonical);
      expect(metadata.robots).toBeUndefined();
      expect(paperReadsMock.readSlugs).toEqual([]);
      expect(catalogMock.getExamCalls).toBe(1);
      expect(catalogMock.getChapterCalls).toBe(1);

      const pageTree = await NtpcTrackDetailPageView({ track, kind, slug });

      // React.cache deduplicates catalog loads across metadata + page view
      expect(catalogMock.getExamCalls).toBe(1);
      expect(catalogMock.getChapterCalls).toBe(1);
      // Only the single active language paper is read on the server (down from 4)
      expect(paperReadsMock.readSlugs).toEqual([expectedPaperSlug]);

      const clientEl = extractDetailClientElement(pageTree);
      const props = clientEl.props;
      // Regression guard: full bilingual enPaper/hiPaper props must never return
      expect('enPaper' in props).toBe(false);
      expect('hiPaper' in props).toBe(false);

      const preview = props.initialPreview as NtpcPaperPreview;
      expect(preview).not.toBeNull();
      expect(preview.testSlug).toBe(expectedPaperSlug);
      expect(preview.language).toBe('en');
      expect(preview.totalQuestions).toBe(100);
      expect(preview.questions).toHaveLength(DETAIL_PREVIEW_QUESTION_LIMIT);
      expect(preview.sections).toEqual([
        expect.objectContaining({ code: 'MATH', questionCount: 30, maxMarks: 30, sharePercent: 30 }),
        expect.objectContaining({
          code: 'REASONING',
          questionCount: 30,
          maxMarks: 30,
          sharePercent: 30,
        }),
        expect.objectContaining({ code: 'GA', questionCount: 40, maxMarks: 40, sharePercent: 40 }),
      ]);

      // Verify serialized RSC props contain <= 20 questions and zero inactive-language questions
      const serializedProps = JSON.stringify(props);
      expect(serializedProps).toContain('q-en-1');
      expect(serializedProps).toContain('q-en-20');
      expect(serializedProps).not.toContain('q-en-21');
      expect(serializedProps).not.toContain('q-hi-1');
      expect(serializedProps).not.toContain('correctIndex');
      expect(serializedProps).not.toContain('correct_index');
      expect(serializedProps).not.toContain('explanationEn');
      expect(serializedProps).not.toContain('explanationHi');
    },
  );

  it('returns noindex metadata and performs zero paper reads for unknown slugs', async () => {
    const metadata = await buildNtpcDetailMetadata('graduate', 'pyq', 'non-existent-shift');
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(paperReadsMock.readSlugs).toEqual([]);

    const meta = await resolveTrackPaperDetailMeta('graduate', 'pyq', 'non-existent-shift');
    expect(meta).toBeNull();
    expect(paperReadsMock.readSlugs).toEqual([]);
  });

  it('performs zero paper reads on canonical permanentRedirect and notFound', async () => {
    await expect(
      NtpcTrackDetailPageView({
        track: 'graduate',
        kind: 'pyq',
        slug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/rrb-ntpc-graduate/pyq/cbt-1-16-march-2026-shift-1/');
    expect(navMock.redirects).toEqual(['/rrb-ntpc-graduate/pyq/cbt-1-16-march-2026-shift-1/']);
    expect(paperReadsMock.readSlugs).toEqual([]);

    await expect(
      NtpcTrackDetailPageView({
        track: 'graduate',
        kind: 'pyq',
        slug: 'missing-shift',
      }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(paperReadsMock.readSlugs).toEqual([]);
  });

  it('handles single-language Hindi-only shifts and bilingualTest mocks gracefully', async () => {
    const hiOnly = await loadTrackPaperDetailData(
      'graduate',
      'pyq',
      'cbt-1-17-march-2026-shift-2',
    );
    expect(hiOnly?.initialPreview?.language).toBe('hi');
    expect(hiOnly?.initialPreview?.testSlug).toBe('rrb-ntpc-graduate-2026-03-17-shift-2-hi');
    expect(hiOnly?.initialPreview?.questions).toHaveLength(20);
    expect(paperReadsMock.readSlugs).toEqual(['rrb-ntpc-graduate-2026-03-17-shift-2-hi']);

    paperReadsMock.readSlugs = [];
    const bilingualMock = await loadTrackPaperDetailData(
      'graduate',
      'mock',
      'cbt-1-full-test-02',
    );
    expect(bilingualMock?.initialPreview?.language).toBe('en');
    expect(bilingualMock?.initialPreview?.testSlug).toBe('rrb-ntpc-graduate-cbt-1-full-test-02');
    expect(bilingualMock?.initialPreview?.questions).toHaveLength(20);
    expect(paperReadsMock.readSlugs).toEqual(['rrb-ntpc-graduate-cbt-1-full-test-02']);
  });

  it('renders accurate full-paper section breakdown, chapter links, and 20 preview questions in SSR HTML', async () => {
    const pageTree = await NtpcTrackDetailPageView({
      track: 'graduate',
      kind: 'pyq',
      slug: 'cbt-1-16-march-2026-shift-1',
    });
    const html = renderToStaticMarkup(pageTree);

    // Full-paper heading count & load-more remaining count preserved on initial render
    expect(html).toContain('Available Public Questions Preview (100)');
    expect(html).toContain('Load More Questions (80 remaining)');
    // Full-paper section distribution table with accurate counts and chapter links
    expect(html).toContain('Mathematics');
    expect(html).toContain('30%');
    expect(html).toContain('General Awareness');
    expect(html).toContain('40%');
    expect(html).toMatch(/href="\/rrb-ntpc-graduate\/chapter\/percentages\/?"/);
    expect(html).toMatch(/href="\/rrb-ntpc-graduate\/chapter\/indian-freedom-movement\/?"/);
    // First 20 questions rendered, question 21 not serialized/rendered
    expect(html).toContain('English Question 1:');
    expect(html).toContain('English Question 20:');
    expect(html).not.toContain('English Question 21:');
    // JSON-LD preserved
    expect(html).toContain('application/ld+json');
    expect(html).toContain('"@type":"BreadcrumbList"');
  });

  it('shrinks serialized RSC question payload by ~90% compared to full bilingual enPaper+hiPaper', () => {
    const enPaper = paperReadsMock.bySlug['rrb-ntpc-graduate-2026-03-16-shift-1-en']!;
    const hiPaper = paperReadsMock.bySlug['rrb-ntpc-graduate-2026-03-16-shift-1-hi']!;
    const beforeBytes = Buffer.byteLength(JSON.stringify({ enPaper, hiPaper }), 'utf8');
    const afterBytes = Buffer.byteLength(
      JSON.stringify({ initialPreview: buildNtpcPaperPreview(enPaper, 'en') }),
      'utf8',
    );
    const reductionRatio = (beforeBytes - afterBytes) / beforeBytes;

    expect(reductionRatio).toBeGreaterThan(0.85);
  });

  it('keeps React.cache wrapping on loadTrackCatalogData in source', () => {
    const source = readFileSync(
      path.join(process.cwd(), 'src/server/ntpc-graduate.ts'),
      'utf8',
    );
    expect(source).toContain('export const loadTrackCatalogData = cache(');
  });
});

describe('GraduatePaperDetailClient lazy paper fetch & caching logic', () => {
  const enPaper = make100QuestionPaper('rrb-ntpc-graduate-2026-03-16-shift-1-en', 'en');
  const preview = buildNtpcPaperPreview(enPaper, 'en');

  it('does not trigger a client fetch on initial render', () => {
    expect(
      needsFullPaperFetch({
        activeTestSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
        hasLoadedPaper: false,
        hasError: false,
        lang: 'en',
        initialPreview: preview,
        visibleCount: DETAIL_PREVIEW_QUESTION_LIMIT,
        sectionFilter: 'all',
        query: '',
      }),
    ).toBe(false);
  });

  it('triggers a client fetch on Load More, search query, section filter, and language toggle', () => {
    // Load More
    expect(
      needsFullPaperFetch({
        activeTestSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
        hasLoadedPaper: false,
        hasError: false,
        lang: 'en',
        initialPreview: preview,
        visibleCount: 45,
        sectionFilter: 'all',
        query: '',
      }),
    ).toBe(true);

    // Search query
    expect(
      needsFullPaperFetch({
        activeTestSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
        hasLoadedPaper: false,
        hasError: false,
        lang: 'en',
        initialPreview: preview,
        visibleCount: 20,
        sectionFilter: 'all',
        query: 'Percentages',
      }),
    ).toBe(true);

    // Section filter
    expect(
      needsFullPaperFetch({
        activeTestSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-en',
        hasLoadedPaper: false,
        hasError: false,
        lang: 'en',
        initialPreview: preview,
        visibleCount: 20,
        sectionFilter: 'GA',
        query: '',
      }),
    ).toBe(true);

    // Language toggle
    expect(
      needsFullPaperFetch({
        activeTestSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
        hasLoadedPaper: false,
        hasError: false,
        lang: 'hi',
        initialPreview: preview,
        visibleCount: 20,
        sectionFilter: 'all',
        query: '',
      }),
    ).toBe(true);
  });

  it('avoids duplicate fetches when paper is already cached or while awaiting retry after error', () => {
    expect(
      needsFullPaperFetch({
        activeTestSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
        hasLoadedPaper: true,
        hasError: false,
        lang: 'hi',
        initialPreview: preview,
        visibleCount: 45,
        sectionFilter: 'GA',
        query: 'Freedom',
      }),
    ).toBe(false);

    expect(
      needsFullPaperFetch({
        activeTestSlug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi',
        hasLoadedPaper: false,
        hasError: true,
        lang: 'hi',
        initialPreview: preview,
        visibleCount: 20,
        sectionFilter: 'all',
        query: '',
      }),
    ).toBe(false);
  });

  it('fetches full PaperPayload via GET /api/mocks/[slug]/paper/ and surfaces errors for retry recovery', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: { message: 'Temporary outage' } }), {
          status: 503,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, data: enPaper }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    // First attempt fails -> surfaces server error message for inline retry UI
    await expect(fetchPublicPaper('rrb-ntpc-graduate-2026-03-16-shift-1-en')).rejects.toThrow(
      'Temporary outage',
    );

    // Retry succeeds -> returns full 100-question PaperPayload
    const loaded = await fetchPublicPaper('rrb-ntpc-graduate-2026-03-16-shift-1-en');
    expect(loaded.questions).toHaveLength(100);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/mocks/rrb-ntpc-graduate-2026-03-16-shift-1-en/paper/',
      expect.objectContaining({ headers: { accept: 'application/json' } }),
    );
  });

  it('renders GraduatePaperDetailClient cleanly when initialPreview is null', () => {
    const html = renderToStaticMarkup(
      createElement(GraduatePaperDetailClient, {
        track: 'graduate',
        kind: 'pyq',
        item: {
          track: 'graduate',
          baseSlug: 'cbt-1-16-march-2026-shift-1',
          year: '2026',
          dateIso: '2026-03-16',
          dateLabelEn: '16 March 2026',
          dateLabelHi: '16 मार्च 2026',
          shiftNumber: 1,
          stage: 'cbt1',
          titleEn: '16 March 2026 · Shift 1',
          titleHi: '16 मार्च 2026 · शिफ्ट 1',
          fullTitleEn: 'RRB NTPC Graduate 16 March 2026 Shift 1',
          fullTitleHi: 'आरआरबी एनटीपीसी स्नातक 16 मार्च 2026 शिफ्ट 1',
          totalQuestions: 100,
          durationMin: 90,
          totalMarks: 100,
          enTest: sampleCatalog[0]!,
          hiTest: sampleCatalog[1]!,
        },
        requestedLang: null,
        initialPreview: null,
        relatedShifts: [],
        relatedMocks: [],
      }),
    );

    expect(html).toContain('RRB NTPC Graduate 16 March 2026 Shift 1');
    expect(html).toContain('100 Questions');
    expect(html).toContain('90 Minutes');
  });
});
