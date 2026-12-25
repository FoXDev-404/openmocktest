import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ESLint } from 'eslint';
import { describe, expect, it, vi } from 'vitest';
import { BilingualText } from '@/components/BilingualText';
import { LangToggle } from '@/components/LangToggle';
import { ResultHeader } from '@/components/ResultHeader';
import { RichText } from '@/components/RichText';
import { SiteHeader } from '@/components/SiteHeader';
import { CbtBlueprintLanding } from '@/components/cbt/CbtBlueprintLanding';
import { CbtRunnerOverlay } from '@/components/cbt/CbtRunnerOverlay';
import { GraduatePaperDetailClient } from '@/components/graduate/GraduatePaperDetailClient';
import { ChapterDrillRow, PaperActionRow } from '@/components/graduate/PaperActionRow';
import { PyqListingClient } from '@/components/graduate/PyqListingClient';
import { DailyQuiz } from '@/components/home/DailyQuiz';
import { ExamPage } from '@/components/hub/CatalogPages';
import { Explorer } from '@/components/hub/Explorer';
import { ChapterTable } from '@/components/result/ChapterTable';
import { SscCglPaperRow } from '@/components/ssc-cgl/SscCglPaperRow';
import { SscGdPaperRow } from '@/components/ssc-gd/SscGdPaperRow';
import { hasDevanagari, splitBilingualSegments } from '@/lib/lang';
import type { GraduateShiftItem } from '@/lib/ntpc-graduate';
import type { SscCglShiftItem } from '@/lib/ssc-cgl-hub';
import type { SscGdShiftItem } from '@/lib/ssc-gd-hub';
import type { CatalogTest, ChapterDirectoryEntry } from '@/server/catalog';
import { getCbtStore } from '@/store/useCbtStore';
import type { DailyQuizPayload, GradeResponse, TestSummary } from '@/types/domain';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('@/server/catalog', () => ({
  getChapterDirectories: async () => [
    {
      chapterSlug: 'number-system',
      titleEn: 'Number System',
      titleHi: 'संख्या पद्धति',
      totalQuestions: 25,
      languages: ['en', 'hi'],
    } satisfies ChapterDirectoryEntry,
  ],
  getExamPublishedCounts: async () => ({
    'ssc-gd': { shifts: 0, uniqueDrills: 1, mocks: 1 },
  }),
  getExam: async () => ({
    exam: { nameEn: 'SSC GD' },
    sections: [
      { id: 'math', nameEn: 'Mathematics', nameHi: 'गणित', questionCount: 20 },
    ],
    tests: [],
  }),
}));

const ROOT = process.cwd();

function sampleCatalogTest(overrides: Partial<CatalogTest> = {}): CatalogTest {
  return {
    examSlug: 'rrb-ntpc-graduate',
    slug: 'rrb-ntpc-grad-2026-03-23-s1-en',
    setSlug: '2026-03-23-s1-en',
    kind: 'pyq_shift',
    titleEn: 'RRB NTPC Graduate 23 Mar 2026 Shift 1',
    titleHi: 'आरआरबी एनटीपीसी 23 मार्च 2026 शिफ्ट 1',
    totalQuestions: 100,
    totalMarks: '100',
    durationSec: 5400,
    marksCorrect: '1.00',
    marksWrong: '0.33',
    isFree: true,
    ...overrides,
  };
}

function sampleShiftItem(): GraduateShiftItem {
  const enTest = sampleCatalogTest();
  const hiTest = sampleCatalogTest({
    slug: 'rrb-ntpc-grad-2026-03-23-s1-hi',
    setSlug: '2026-03-23-s1-hi',
  });
  return {
    baseSlug: 'rrb-ntpc-grad-2026-03-23-s1',
    dateIso: '2026-03-23',
    dateLabelEn: '23 Mar 2026',
    dateLabelHi: '23 मार्च 2026',
    shiftNumber: 1,
    titleEn: '23 Mar 2026 — Shift 1',
    titleHi: '23 मार्च 2026 — शिफ्ट 1',
    fullTitleEn: 'RRB NTPC Graduate · 23 Mar 2026 (Shift 1)',
    fullTitleHi: 'आरआरबी एनटीपीसी स्नातक · 23 मार्च 2026 (शिफ्ट 1)',
    totalQuestions: 100,
    totalMarks: 100,
    durationMin: 90,
    marksCorrect: 1,
    marksWrong: 0.33,
    enTest,
    hiTest,
  } as unknown as GraduateShiftItem;
}

describe('Shared bilingual utilities and components', () => {
  it('detects Devanagari text and splits mixed-language segments without wrapping separators', () => {
    expect(hasDevanagari('हिंदी')).toBe(true);
    expect(hasDevanagari('EN / हिंदी')).toBe(true);
    expect(hasDevanagari('English Only')).toBe(false);

    expect(splitBilingualSegments('EN / हिंदी')).toEqual([
      { text: 'EN', lang: 'en' },
      { text: ' / ' },
      { text: 'हिंदी', lang: 'hi' },
    ]);

    expect(splitBilingualSegments('हिंदी (EN में बदलें)')).toEqual([
      { text: 'हिंदी', lang: 'hi' },
      { text: ' (' },
      { text: 'EN', lang: 'en' },
      { text: ' ' },
      { text: 'में बदलें', lang: 'hi' },
      { text: ')' },
    ]);
  });

  it('renders BilingualText in mixed, explicit-lang, and primary/secondary modes', () => {
    const mixed = renderToStaticMarkup(createElement(BilingualText, { text: 'EN / हिंदी' }));
    expect(mixed).toBe('<span lang="en">EN</span> / <span lang="hi">हिंदी</span>');

    const explicit = renderToStaticMarkup(
      createElement(BilingualText, { text: 'हिंदी', lang: 'hi' }),
    );
    expect(explicit).toBe('<span lang="hi">हिंदी</span>');

    const pairedEn = renderToStaticMarkup(
      createElement(BilingualText, {
        primary: 'Number System',
        secondary: 'संख्या पद्धति',
        primaryLang: 'en',
        secondaryLang: 'hi',
        primaryAs: 'p',
        secondaryAs: 'p',
      }),
    );
    expect(pairedEn).toBe('<p>Number System</p><p lang="hi">संख्या पद्धति</p>');

    const pairedHi = renderToStaticMarkup(
      createElement(BilingualText, {
        primary: 'संख्या पद्धति',
        secondary: 'Number System',
        primaryLang: 'hi',
        secondaryLang: 'en',
        primaryAs: 'p',
        secondaryAs: 'p',
      }),
    );
    expect(pairedHi).toBe('<p>संख्या पद्धति</p><p lang="en">Number System</p>');
  });

  it('renders LangToggle in segmented and single-button toggle modes with explicit lang spans', () => {
    const segmented = renderToStaticMarkup(
      createElement(LangToggle, {
        mode: 'segmented',
        lang: 'en',
        onChange: () => {},
        ariaLabel: 'Language Switcher',
        enLabel: 'EN',
        hiLabel: 'हिंदी',
        buttonIdPrefix: 'lang-btn',
      }),
    );
    expect(segmented).toContain('role="group"');
    expect(segmented).toContain('id="lang-btn-en"');
    expect(segmented).toContain('id="lang-btn-hi"');
    expect(segmented).toContain('<span lang="en">EN</span>');
    expect(segmented).toContain('<span lang="hi">हिंदी</span>');

    const single = renderToStaticMarkup(
      createElement(LangToggle, {
        mode: 'toggle',
        id: 'cbt-lang-btn',
        label: 'EN / हिंदी',
        onToggle: () => {},
      }),
    );
    expect(single).toContain('id="cbt-lang-btn"');
    expect(single).toContain('<span lang="en">EN</span> / <span lang="hi">हिंदी</span>');
  });

  it('forwards optional lang prop on RichText to the root div', () => {
    const hiHtml = renderToStaticMarkup(
      createElement(RichText, { html: '<p>प्रश्न</p>', lang: 'hi' }),
    );
    expect(hiHtml).toContain('<div lang="hi">');

    const enHtml = renderToStaticMarkup(
      createElement(RichText, { html: '<p>Question</p>', lang: 'en' }),
    );
    expect(enHtml).toContain('<div lang="en">');

    const defaultHtml = renderToStaticMarkup(
      createElement(RichText, { html: '<p>Plain</p>' }),
    );
    expect(defaultHtml).not.toContain(' lang="');
  });
});

describe('Adopted bilingual components emit WCAG H58 lang attributes', () => {
  it('SiteHeader and ResultHeader tag EN and हिंदी buttons with lang="en" and lang="hi"', () => {
    const headerHtml = renderToStaticMarkup(
      createElement(SiteHeader, { lang: 'en', onLanguageChange: () => {} }),
    );
    expect(headerHtml).toContain('<span lang="en">EN</span>');
    expect(headerHtml).toContain('<span lang="hi">हिंदी</span>');

    const resultHeaderHtml = renderToStaticMarkup(
      createElement(ResultHeader, {
        lang: 'hi',
        onLanguageChange: () => {},
        signInHref: '/login/',
      }),
    );
    expect(resultHeaderHtml).toContain('id="lang-btn-en"');
    expect(resultHeaderHtml).toContain('id="lang-btn-hi"');
    expect(resultHeaderHtml).toContain('<span lang="en">EN</span>');
    expect(resultHeaderHtml).toContain('<span lang="hi">हिंदी</span>');
  });

  it('CbtRunnerOverlay tags EN / हिंदी and हिंदी / EN toggle segments', () => {
    const paper = buildAttemptPaperPayload();
    const firstQ = paper.questions[0];
    if (!firstQ) throw new Error('Expected fixture question');
    const store = getCbtStore(`bilingual-runner-${crypto.randomUUID()}`);
    store.getState().startTest('hash-bilingual', firstQ.id, 0);

    const enHtml = renderToStaticMarkup(
      createElement(CbtRunnerOverlay, {
        store,
        hydrated: true,
        paper,
        activeQuestions: paper.questions,
        stage: 'runner',
        lang: 'en',
        partD: null,
        startedAt: store.getState().startedAt,
        clientAttemptUid: store.getState().clientAttemptUid,
        candidateName: null,
        isAuthenticated: false,
        onToggleLang: () => {},
      }),
    );
    expect(enHtml).toContain('<span lang="en">EN</span> / <span lang="hi">हिंदी</span>');

    const hiHtml = renderToStaticMarkup(
      createElement(CbtRunnerOverlay, {
        store,
        hydrated: true,
        paper,
        activeQuestions: paper.questions,
        stage: 'runner',
        lang: 'hi',
        partD: null,
        startedAt: store.getState().startedAt,
        clientAttemptUid: store.getState().clientAttemptUid,
        candidateName: null,
        isAuthenticated: false,
        onToggleLang: () => {},
      }),
    );
    expect(hiHtml).toContain('<span lang="hi">हिंदी</span> / <span lang="en">EN</span>');
  });

  it('CbtBlueprintLanding tags Interface and default language toggle labels', () => {
    const paper = buildAttemptPaperPayload();
    const htmlEn = renderToStaticMarkup(
      createElement(CbtBlueprintLanding, {
        paper,
        activeQuestions: paper.questions,
        lang: 'en',
        partD: null,
        hasPartDVariants: false,
        hasInProgressAttempt: false,
        paperMismatch: false,
        previousResult: null,
        onToggleLang: () => {},
        onChangePartD: () => {},
        onLaunchCbt: () => {},
        onRestartFresh: () => {},
      }),
    );
    expect(htmlEn).toContain('<span lang="en">EN</span> / <span lang="hi">हिंदी</span>');
    expect(htmlEn).toContain('id="hero-lang-toggle"');
    expect(htmlEn).toContain('<span lang="en">Default</span>: <span lang="en">EN</span> ⇄ <span lang="en">HI</span>');

    const htmlHi = renderToStaticMarkup(
      createElement(CbtBlueprintLanding, {
        paper,
        activeQuestions: paper.questions,
        lang: 'hi',
        partD: null,
        hasPartDVariants: false,
        hasInProgressAttempt: false,
        paperMismatch: false,
        previousResult: null,
        onToggleLang: () => {},
        onChangePartD: () => {},
        onLaunchCbt: () => {},
        onRestartFresh: () => {},
      }),
    );
    expect(htmlHi).toContain('<span lang="hi">डिफ़ॉल्ट</span>: <span lang="hi">हिंदी</span> ⇄ <span lang="hi">अंग्रेज़ी</span>');
  });

  it('ChapterTable sets lang="hi" on secondary when lang="en" and lang="en" when lang="hi"', () => {
    const test = {
      slug: 'demo-test',
      examSlug: 'rrb-ntpc-graduate',
      examNameEn: 'RRB NTPC Graduate',
      examNameHi: 'आरआरबी एनटीपीसी स्नातक',
      kind: 'full',
      titleEn: 'Mock 1',
      titleHi: 'मॉक 1',
      totalQuestions: 10,
      totalMarks: 10,
      durationSec: 600,
      marksCorrect: 1,
      marksWrong: 0.33,
      language: null,
    } as unknown as TestSummary;
    const result = {
      attemptId: 'a1',
      testSlug: 'demo-test',
      score: 8,
      totalMarks: 10,
      accuracy: 80,
      correct: 8,
      wrong: 2,
      unattempted: 0,
      timeTakenSec: 300,
      percentile: 85,
      rankRange: 'Top 15%',
      chapters: [
        {
          chapterSlug: 'percentage',
          nameEn: 'Percentage',
          nameHi: 'प्रतिशत',
          sectionCode: 'B',
          total: 5,
          attempted: 5,
          right: 4,
          wrong: 1,
          unattempted: 0,
          netMarks: 3.67,
          maxMarks: 5,
          accuracy: 80,
          status: 'strong',
        },
      ],
      gradedQuestions: [],
    } as unknown as GradeResponse;
    const sections = [
      {
        code: 'B',
        nameEn: 'Mathematics',
        nameHi: 'गणित',
        questionCount: 5,
        subjectKey: 'maths' as const,
        topicsEn: 'Percentage',
        topicsHi: 'प्रतिशत',
        sortOrder: 1,
      },
    ];

    const enHtml = renderToStaticMarkup(
      createElement(ChapterTable, { lang: 'en', test, result, sections, onToast: () => {} }),
    );
    expect(enHtml).toContain('<p lang="hi" class="text-[11px] text-slate-500">प्रतिशत</p>');

    const hiHtml = renderToStaticMarkup(
      createElement(ChapterTable, { lang: 'hi', test, result, sections, onToast: () => {} }),
    );
    expect(hiHtml).toContain('<p lang="en" class="text-[11px] text-slate-500">Percentage</p>');
  });

  it('Explorer tags EN & हिंदी, English, and हिंदी filter buttons', () => {
    const tests: CatalogTest[] = [
      sampleCatalogTest({
        slug: 'rrb-ntpc-graduate-2026-03-23-shift-1-en',
        setSlug: '2026-03-23-shift-1-en',
        titleEn: 'RRB NTPC Graduate 23 Mar 2026 Shift 1',
      }),
      sampleCatalogTest({
        slug: 'rrb-ntpc-graduate-2026-03-23-shift-1-hi',
        setSlug: '2026-03-23-shift-1-hi',
        titleEn: 'RRB NTPC Graduate 23 Mar 2026 Shift 1',
      }),
    ];
    const html = renderToStaticMarkup(createElement(Explorer, { tests, examName: 'RRB NTPC' }));
    expect(html).toContain('<span lang="en">EN</span> &amp; <span lang="hi">हिंदी</span>');
    expect(html).toContain('<span lang="en">English</span>');
    expect(html).toContain('<span lang="hi">हिंदी</span>');
  });

  it('CatalogPages tags हिंदी badge and Hindi section name cells with lang="hi"', async () => {
    const pyqHtml = renderToStaticMarkup(await ExamPage({ slug: 'ssc-gd', view: 'pyq' }));
    expect(pyqHtml).toContain('<span lang="en">EN</span> · <span lang="hi">हिंदी</span>');

    const hubHtml = renderToStaticMarkup(await ExamPage({ slug: 'ssc-gd', view: 'hub' }));
    expect(hubHtml).toContain('<span lang="hi">गणित</span>');
  });

  it('PaperActionRow, ChapterDrillRow, PyqListingClient, GraduatePaperDetailClient, SscCglPaperRow, and SscGdPaperRow tag language buttons', () => {
    const shift = sampleShiftItem();

    const rowHtml = renderToStaticMarkup(
      createElement(PaperActionRow, {
        kind: 'pyq',
        item: shift,
        detailHref: '/rrb-ntpc-graduate/pyq/cbt-1-23-march-2026-shift-1/',
        pageLang: 'en',
      }),
    );
    expect(rowHtml).toContain('<span lang="en">English</span>');
    expect(rowHtml).toContain('<span lang="hi">हिन्दी</span>');

    const chapterHtml = renderToStaticMarkup(
      createElement(ChapterDrillRow, {
        chapter: {
          chapterSlug: 'percentage',
          titleEn: 'Percentage',
          titleHi: 'प्रतिशत',
          totalQuestions: 20,
          languages: ['en', 'hi'],
        },
        pageLang: 'en',
      }),
    );
    expect(chapterHtml).toContain('<span lang="en">English</span>');
    expect(chapterHtml).toContain('<span lang="hi">हिन्दी</span>');

    const pyqHtml = renderToStaticMarkup(
      createElement(PyqListingClient, {
        track: 'graduate',
        shifts: [shift],
        years: ['2026'],
        lang: 'en',
      }),
    );
    expect(pyqHtml).toContain('<span lang="en">English</span>');
    expect(pyqHtml).toContain('<span lang="hi">हिन्दी</span>');

    const detailHtml = renderToStaticMarkup(
      createElement(GraduatePaperDetailClient, {
        kind: 'pyq',
        item: shift,
        requestedLang: 'en',
        initialPreview: null,
        relatedShifts: [],
        relatedMocks: [],
      }),
    );
    expect(detailHtml).toContain('<span lang="en">English</span>');
    expect(detailHtml).toContain('<span lang="hi">हिन्दी</span>');

    const cglItem = {
      slug: 'tier-1-2025-09-12-shift-1',
      baseSlug: '2025-09-12-shift-1',
      examDate: '2025-09-12',
      dateLabelEn: '12 Sep 2025',
      dateLabelHi: '12 सितम्बर 2025',
      shiftNumber: 1,
      titleEn: '12 Sep 2025 — Shift 1',
      titleHi: '12 सितम्बर 2025 — शिफ्ट 1',
      fullTitleEn: 'SSC CGL · 12 Sep 2025 (Shift 1)',
      fullTitleHi: 'SSC CGL · 12 सितम्बर 2025 (शिफ्ट 1)',
      totalQuestions: 100,
      totalMarks: 200,
      durationMin: 60,
      marksCorrect: 2,
      marksWrong: 0.5,
      enTest: shift.enTest,
      hiTest: shift.hiTest,
    } as unknown as SscCglShiftItem;
    const cglHtml = renderToStaticMarkup(
      createElement(SscCglPaperRow, { item: cglItem, pageLang: 'en' }),
    );
    expect(cglHtml).toContain('<span lang="en">English</span>');
    expect(cglHtml).toContain('<span lang="hi">हिन्दी</span>');

    const gdItem = {
      slug: 'constable-2026-02-04-shift-1',
      baseSlug: '2026-02-04-shift-1',
      examDate: '2026-02-04',
      dateLabelEn: '4 Feb 2026',
      dateLabelHi: '4 फरवरी 2026',
      shiftNumber: 1,
      titleEn: '4 Feb 2026 — Shift 1',
      titleHi: '4 फरवरी 2026 — शिफ्ट 1',
      fullTitleEn: 'SSC GD · 4 Feb 2026 (Shift 1)',
      fullTitleHi: 'SSC GD · 4 फरवरी 2026 (शिफ्ट 1)',
      hasEnPartD: true,
      hasHiPartD: true,
      enQuestions: 80,
      hiQuestions: 80,
      enDurationMin: 60,
      hiDurationMin: 60,
      enMarks: 160,
      hiMarks: 160,
      marksCorrect: 2,
      marksWrong: 0.25,
      enTest: shift.enTest,
      hiTest: shift.hiTest,
    } as unknown as SscGdShiftItem;
    const gdHtml = renderToStaticMarkup(
      createElement(SscGdPaperRow, { item: gdItem, pageLang: 'en' }),
    );
    expect(gdHtml).toContain('<span lang="en">English</span>');
    expect(gdHtml).toContain('<span lang="hi">हिन्दी</span>');
  });

  it('DailyQuiz tags standalone toggle and passes resolved lang to RichText including fallback-to-English', () => {
    const payload: DailyQuizPayload = {
      quizDate: '2026-12-24',
      questions: [
        {
          id: 'q1',
          chapterNameEn: 'Polity',
          chapterNameHi: null,
          imageUrl: null,
          subjectKey: 'gk',
          passageEn: '<p>Read the passage carefully.</p>',
          passageHi: null,
          textEn: '<p>Which article guarantees equality?</p>',
          textHi: null,
          optionsEn: ['Article 14', 'Article 19', 'Article 21', 'Article 32'],
          optionsHi: null,
        },
        {
          id: 'q2',
          chapterNameEn: 'History',
          chapterNameHi: 'इतिहास',
          imageUrl: null,
          subjectKey: 'gk',
          passageEn: null,
          passageHi: null,
          textEn: '<p>Question 2</p>',
          textHi: '<p>प्रश्न 2</p>',
          optionsEn: ['A', 'B', 'C', 'D'],
          optionsHi: ['अ', 'ब', 'स', 'द'],
        },
        {
          id: 'q3',
          chapterNameEn: 'Maths',
          chapterNameHi: 'गणित',
          imageUrl: null,
          subjectKey: 'maths',
          passageEn: null,
          passageHi: null,
          textEn: '<p>Question 3</p>',
          textHi: '<p>प्रश्न 3</p>',
          optionsEn: ['1', '2', '3', '4'],
          optionsHi: ['१', '२', '३', '४'],
        },
      ],
    };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['daily-quiz'], payload);

    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client },
        createElement(DailyQuiz, { standalone: true }),
      ),
    );
    expect(html).toContain('<span lang="en">EN</span> / <span lang="hi">हिंदी</span>');
    expect(html).toContain('<div lang="en" class="mb-3 text-sm"><p>Read the passage carefully.</p></div>');
    expect(html).toContain('<div lang="en" class="question-prose "><p>Which article guarantees equality?</p></div>');
    expect(html).toContain('<div lang="en" class="question-prose min-w-0 flex-1">Article 14</div>');
  });
});

describe('Automated ESLint bilingual/require-devanagari-lang rule and guardrails', () => {
  it('flags unannotated Devanagari JSX strings and allows properly annotated or helper-wrapped text', async () => {
    const eslint = new ESLint({ cwd: ROOT });

    const invalidCases = [
      'export function Bad1() { return <span>हिंदी</span>; }',
      'export function Bad2() { return <button>{"EN / हिंदी"}</button>; }',
      'export function Bad3({ language }: { language: "en" | "hi" }) { return <button>{language === "en" ? "EN" : "हिंदी"}</button>; }',
      'export function Bad4({ lang }: { lang: "en" | "hi" }) { return <button>{lang === "en" ? "EN / हिंदी" : "हिंदी / EN"}</button>; }',
    ];

    for (const code of invalidCases) {
      const [result] = await eslint.lintText(code, {
        filePath: join(ROOT, 'src/components/__virtual_negative_test__.tsx'),
      });
      const ruleIds = (result?.messages ?? []).map((m) => m.ruleId);
      expect(ruleIds).toContain('bilingual/require-devanagari-lang');
    }

    const validCases = [
      'export function Good1() { return <span lang="hi">हिंदी</span>; }',
      'import { BilingualText } from "@/components/BilingualText"; export function Good2() { return <BilingualText text="EN / हिंदी" />; }',
      'import { LangToggle } from "@/components/LangToggle"; export function Good3() { return <LangToggle mode="toggle" label="EN / हिंदी" onToggle={() => {}} />; }',
      'export function Good4({ hi }: { hi: boolean }) { return <span>{hi ? "प्रश्न" : "Questions"}</span>; }',
    ];

    for (const code of validCases) {
      const [result] = await eslint.lintText(code, {
        filePath: join(ROOT, 'src/components/__virtual_positive_test__.tsx'),
      });
      const bilingualErrors = (result?.messages ?? []).filter(
        (m) => m.ruleId === 'bilingual/require-devanagari-lang',
      );
      expect(bilingualErrors).toHaveLength(0);
    }
  });

  it('preserves root html lang="en" and dynamic document.documentElement.lang syncing guardrails', () => {
    const layoutSource = readFileSync(join(ROOT, 'src/app/layout.tsx'), 'utf8');
    expect(layoutSource).toContain('<html lang="en"');

    for (const relPath of [
      'src/components/cbt/CbtPageClient.tsx',
      'src/components/graduate/GraduatePageChrome.tsx',
      'src/components/Revision.tsx',
    ]) {
      const src = readFileSync(join(ROOT, relPath), 'utf8');
      expect(src).toContain('document.documentElement.lang =');
    }
  });
});
