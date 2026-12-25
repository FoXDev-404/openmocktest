import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Accordion,
  AccordionItem,
  LiveRegion,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  prefersReducedMotion,
  resolveRovingTabIndex,
} from '@/components/a11y';
import { Hero } from '@/components/home/Hero';
import { ExamExplorer } from '@/components/home/ExamExplorer';
import { FaqSection } from '@/components/home/FaqSection';
import { CbtBlueprintLanding } from '@/components/cbt/CbtBlueprintLanding';
import { ChapterTable } from '@/components/result/ChapterTable';
import { Explorer } from '@/components/hub/Explorer';
import { HOME_FAQS } from '@/config/home';
import { verifyFaqHtml } from '@/lib/faq-verification';
import type { CatalogTest } from '@/server/catalog';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
}));

const ROOT = process.cwd();

function wrapQuery(node: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return createElement(QueryClientProvider, { client }, node);
}

function assertTablistPanelWiring(html: string) {
  const tabTags = html.match(/<button[^>]*role="tab"[^>]*>/g) ?? [];
  expect(tabTags.length).toBeGreaterThan(0);

  const panelTags = html.match(/<div[^>]*role="tabpanel"[^>]*>/g) ?? [];
  expect(panelTags.length).toBeGreaterThan(0);

  const panelsById = new Map<string, string>();
  for (const tag of panelTags) {
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    const labelledBy = tag.match(/\baria-labelledby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(labelledBy).toBeTruthy();
    panelsById.set(id!, labelledBy!);
  }

  for (const tag of tabTags) {
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    const controls = tag.match(/\baria-controls="([^"]+)"/)?.[1];
    const selected = tag.match(/\baria-selected="([^"]+)"/)?.[1];
    const tabIndex = tag.match(/\btabindex="([^"]+)"/)?.[1];

    expect(id).toBeTruthy();
    expect(controls).toBeTruthy();
    expect(panelsById.has(controls!)).toBe(true);

    if (selected === 'true') {
      expect(tabIndex).toBe('0');
      expect(panelsById.get(controls!)).toBe(id);
    } else {
      expect(tabIndex).toBe('-1');
    }
  }
}

describe('Shared accessible primitives (Tabs, Accordion, LiveRegion, usePausableTimer)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('resolves roving tabindex keys for horizontal and vertical orientations with wrap-around', () => {
    expect(resolveRovingTabIndex('ArrowRight', 0, 3)).toBe(1);
    expect(resolveRovingTabIndex('ArrowRight', 2, 3)).toBe(0);
    expect(resolveRovingTabIndex('ArrowLeft', 0, 3)).toBe(2);
    expect(resolveRovingTabIndex('Home', 2, 3)).toBe(0);
    expect(resolveRovingTabIndex('End', 0, 3)).toBe(2);
    expect(resolveRovingTabIndex('Enter', 1, 3)).toBeNull();
    expect(resolveRovingTabIndex('ArrowRight', 0, 0)).toBeNull();

    expect(resolveRovingTabIndex('ArrowDown', 1, 3, 'vertical')).toBe(2);
    expect(resolveRovingTabIndex('ArrowUp', 0, 3, 'vertical')).toBe(2);
    expect(resolveRovingTabIndex('ArrowRight', 0, 3, 'vertical')).toBeNull();
  });

  it('wires Tabs with deterministic IDs, aria-controls, role="tabpanel", and aria-labelledby', () => {
    const html = renderToStaticMarkup(
      createElement(
        Tabs,
        {
          values: ['one', 'two'],
          activeValue: 'two',
          onChange: () => {},
          idPrefix: 'demo',
        },
        createElement(
          TabList,
          { 'aria-label': 'Demo tabs' },
          createElement(Tab, { value: 'one', index: 0 }, 'One'),
          createElement(Tab, { value: 'two', index: 1 }, 'Two'),
        ),
        createElement(TabPanel, null, 'Panel Two'),
      ),
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Demo tabs"');
    assertTablistPanelWiring(html);
  });

  it('renders AccordionItem with h3 heading, aria-expanded, aria-controls, and hidden on collapsed panels', () => {
    const html = renderToStaticMarkup(
      createElement(
        Accordion,
        { id: 'test-accordion' },
        createElement(
          AccordionItem,
          {
            isOpen: true,
            onToggle: () => {},
            trigger: 'Open Question',
          },
          'Open Answer',
        ),
        createElement(
          AccordionItem,
          {
            isOpen: false,
            onToggle: () => {},
            trigger: 'Closed Question',
          },
          'Closed Answer',
        ),
      ),
    );

    const h3Buttons = html.match(/<h3[^>]*><button[^>]*>/g) ?? [];
    expect(h3Buttons.length).toBe(2);

    const buttons = html.match(/<button[^>]*aria-controls="[^"]+"[^>]*>/g) ?? [];
    expect(buttons.length).toBe(2);
    expect(buttons[0]).toContain('aria-expanded="true"');
    expect(buttons[1]).toContain('aria-expanded="false"');

    const openPanelId = buttons[0]!.match(/aria-controls="([^"]+)"/)![1]!;
    const closedPanelId = buttons[1]!.match(/aria-controls="([^"]+)"/)![1]!;

    const openPanel = html.match(new RegExp(`<div[^>]*id="${openPanelId}"[^>]*>`))?.[0] ?? '';
    const closedPanel = html.match(new RegExp(`<div[^>]*id="${closedPanelId}"[^>]*>`))?.[0] ?? '';

    expect(openPanel).toContain('role="region"');
    expect(openPanel).not.toContain('hidden');
    expect(closedPanel).toContain('role="region"');
    expect(closedPanel).toContain('hidden=""');
  });

  it('keeps LiveRegion mounted with role="status", aria-live="polite", and sr-only when inactive', () => {
    const inactive = renderToStaticMarkup(
      createElement(
        LiveRegion,
        { id: 'status-box', active: false, activeClassName: 'p-3' },
        'Updated text',
      ),
    );
    expect(inactive).toContain('id="status-box"');
    expect(inactive).toContain('role="status"');
    expect(inactive).toContain('aria-live="polite"');
    expect(inactive).toContain('aria-atomic="true"');
    expect(inactive).toContain('class="sr-only"');
    expect(inactive).not.toContain('Updated text');
    expect(inactive).not.toContain('hidden');

    const active = renderToStaticMarkup(
      createElement(
        LiveRegion,
        { id: 'status-box', active: true, activeClassName: 'p-3' },
        'Updated text',
      ),
    );
    expect(active).toContain('role="status"');
    expect(active).toContain('class="p-3"');
    expect(active).toContain('Updated text');

    const assertive = renderToStaticMarkup(
      createElement(LiveRegion, { active: true, politeness: 'assertive' }, 'Alert'),
    );
    expect(assertive).toContain('role="alert"');
    expect(assertive).toContain('aria-live="assertive"');
  });

  it('detects prefers-reduced-motion media query safely', () => {
    expect(prefersReducedMotion()).toBe(false);
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }),
    });
    expect(prefersReducedMotion()).toBe(true);
  });

  it('wires Hero tabs, live explanation box, and pausable timer toggle button', () => {
    const html = renderToStaticMarkup(
      wrapQuery(
        createElement(Hero, {
          query: '',
          onQueryChange: () => {},
          onSearchGo: () => {},
          onChipSearch: () => {},
        }),
      ),
    );

    assertTablistPanelWiring(html);
    expect(html).toContain('id="heroCbtTimer"');
    const toggleBtn = html.match(/<button[^>]*id="heroTimerToggleBtn"[^>]*>/)?.[0] ?? '';
    expect(toggleBtn).toContain('aria-pressed="false"');
    expect(toggleBtn).toContain('aria-label="Pause preview timer"');

    const explanationBox = html.match(/<div[^>]*id="heroExplanationBox"[^>]*>/)?.[0] ?? '';
    expect(explanationBox).toContain('role="status"');
    expect(explanationBox).toContain('aria-live="polite"');
    expect(explanationBox).toContain('aria-atomic="true"');
    expect(explanationBox).toContain('class="sr-only"');
  });

  it('wires ExamExplorer category tabs and mounted #examsEmptyState live region', () => {
    const html = renderToStaticMarkup(
      wrapQuery(
        createElement(ExamExplorer, {
          query: 'zzzz-no-match',
          onQueryChange: () => {},
          category: 'all',
          onCategoryChange: () => {},
        }),
      ),
    );

    assertTablistPanelWiring(html);
    const emptyState = html.match(/<div[^>]*id="examsEmptyState"[^>]*>/)?.[0] ?? '';
    expect(emptyState).toContain('role="status"');
    expect(emptyState).toContain('aria-live="polite"');
    expect(emptyState).toContain('aria-atomic="true"');
    expect(html).toContain('No matching exam hubs found');
  });

  it('wires FaqSection with h3 triggers, aria-controls, hidden collapsed panels, globals.css rule, and verifyFaqHtml compatibility', () => {
    const releaseId = 42;
    const html = renderToStaticMarkup(createElement(FaqSection, { faqs: HOME_FAQS, releaseId }));

    expect(html).toContain(`id="faqAccordion" data-faq-release="${releaseId}"`);
    const h3Matches = html.match(/<h3[^>]*><button[^>]*class="faq-trigger/g) ?? [];
    expect(h3Matches.length).toBe(HOME_FAQS.length);

    const hiddenPanels = html.match(/<div[^>]*hidden=""[^>]*class="faq-content"/g) ?? [];
    expect(hiddenPanels.length).toBe(HOME_FAQS.length - 1);

    // Ensure verifyFaqHtml still validates the rendered FAQ section
    const structured = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: HOME_FAQS.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question.replace(/^\d+\.\s*/, ''),
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    };
    const fullHtml = `<script type="application/ld+json">${JSON.stringify(structured).replaceAll('<', '\\u003c')}</script>${html}`;
    expect(verifyFaqHtml(fullHtml, releaseId, null)).toBe(true);

    const globalsCss = readFileSync(join(ROOT, 'src/app/globals.css'), 'utf8');
    expect(globalsCss).toMatch(/\.faq-content\[hidden\]\s*\{\s*display:\s*none;/);
  });

  it('wires CbtBlueprintLanding, ChapterTable, and Explorer tablists to tabpanels', () => {
    const paper = buildAttemptPaperPayload('en');
    const blueprintHtml = renderToStaticMarkup(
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
    assertTablistPanelWiring(blueprintHtml);

    const chapterHtml = renderToStaticMarkup(
      createElement(ChapterTable, {
        lang: 'en',
        test: paper.test,
        sections: paper.sections,
        result: {
          testSlug: paper.test.slug,
          lang: 'en',
          partD: null,
          timeTakenSec: 600,
          cutoff: null,
          percentile: null,
          score: 10,
          scoreBand: 'high',
          totalMarks: paper.test.totalMarks,
          accuracy: 80,
          correct: 5,
          wrong: 1,
          attempted: 6,
          unattempted: 4,
          solutions: [],
          chapterLinks: null,
          chapters: [
            {
              chapterId: 'ch-1',
              sectionCode: 'A',
              chapterSlug: 'ratio',
              nameEn: 'Ratio',
              nameHi: 'अनुपात',
              total: 5,
              attempted: 4,
              right: 3,
              wrong: 1,
              unattempted: 1,
              netMarks: 5.5,
              maxMarks: 10,
              accuracy: 75,
              status: 'strong',
            },
            {
              chapterId: 'ch-2',
              sectionCode: 'B',
              chapterSlug: 'polity',
              nameEn: 'Polity',
              nameHi: 'राजव्यवस्था',
              total: 5,
              attempted: 2,
              right: 2,
              wrong: 0,
              unattempted: 3,
              netMarks: 4,
              maxMarks: 10,
              accuracy: 100,
              status: 'strong',
            },
          ],
        },
        onToast: () => {},
      }),
    );
    assertTablistPanelWiring(chapterHtml);
    expect(chapterHtml).toContain('id="chapterwise-result-table"');

    const sampleTests: CatalogTest[] = [
      {
        examSlug: 'rrb-ntpc',
        slug: 'rrb-ntpc-graduate-2026-01-10-shift-1-en',
        setSlug: 'set-1',
        titleEn: 'RRB NTPC Graduate 10 Jan 2026 Shift 1 - English',
        titleHi: 'RRB NTPC Graduate 10 Jan 2026 Shift 1 - English',
        kind: 'pyq_shift',
        totalQuestions: 100,
        durationSec: 5400,
        totalMarks: '100',
        marksCorrect: '1',
        marksWrong: '0.33',
        isFree: true,
      },
      {
        examSlug: 'rrb-ntpc',
        slug: 'rrb-ntpc-undergraduate-2026-01-11-shift-1-en',
        setSlug: 'set-2',
        titleEn: 'RRB NTPC Undergraduate 11 Jan 2026 Shift 1 - English',
        titleHi: 'RRB NTPC Undergraduate 11 Jan 2026 Shift 1 - English',
        kind: 'pyq_shift',
        totalQuestions: 100,
        durationSec: 5400,
        totalMarks: '100',
        marksCorrect: '1',
        marksWrong: '0.33',
        isFree: true,
      },
      {
        examSlug: 'rrb-ntpc',
        slug: 'rrb-ntpc-cbt-1-mock-1',
        setSlug: 'set-3',
        titleEn: 'RRB NTPC CBT 1 Full Mock 1',
        titleHi: 'RRB NTPC CBT 1 Full Mock 1',
        kind: 'full',
        totalQuestions: 100,
        durationSec: 5400,
        totalMarks: '100',
        marksCorrect: '1',
        marksWrong: '0.33',
        isFree: true,
      },
    ];
    const explorerHtml = renderToStaticMarkup(
      createElement(Explorer, { tests: sampleTests, examName: 'RRB NTPC' }),
    );
    assertTablistPanelWiring(explorerHtml);
    expect(explorerHtml).toContain('id="tests-grid"');
  });

  it('uses LiveRegion for #dailyQuizResult and #dailyQFeedback in DailyQuiz', () => {
    const source = readFileSync(join(ROOT, 'src/components/home/DailyQuiz.tsx'), 'utf8');
    expect(source).toContain('<LiveStatusRegion');
    expect(source).toContain('id="dailyQFeedback"');
    expect(source).toContain('<LiveRegion');
    expect(source).toContain('id="dailyQuizResult"');
  });
});
