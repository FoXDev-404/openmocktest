import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DataTable, SortableTh } from '@/components/AccessibleTable';
import { DataTable as BarrelDataTable, SortableTh as BarrelSortableTh } from '@/components/a11y';
import { ChapterTable, sanitizeCleanTableClone } from '@/components/result/ChapterTable';
import { ScorecardStudio, buildScorecardCanvasLabel } from '@/components/result/ScorecardStudio';
import { AttemptsTable } from '@/components/dashboard/AttemptsTable';
import { CbtRunnerOverlay } from '@/components/cbt/CbtRunnerOverlay';
import { GraduateHubClient } from '@/components/graduate/GraduateHubClient';
import { SscCglHubClient } from '@/components/ssc-cgl/SscCglHubClient';
import { GraduatePaperDetailClient } from '@/components/graduate/GraduatePaperDetailClient';
import type { ClientAttempt } from '@/server/dashboard-pages';
import { getCbtStore } from '@/store/useCbtStore';
import type { GradeResponse } from '@/types/domain';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
}));

const ROOT = process.cwd();
const paper = buildAttemptPaperPayload('en');

const sampleResult: GradeResponse = {
  testSlug: paper.test.slug,
  lang: 'en',
  partD: null,
  timeTakenSec: 600,
  cutoff: null,
  percentile: 88,
  score: 112.5,
  scoreBand: 'high',
  totalMarks: paper.test.totalMarks,
  accuracy: 82.4,
  correct: 58,
  wrong: 14,
  attempted: 72,
  unattempted: 8,
  solutions: [],
  chapterLinks: null,
  chapters: [
    {
      chapterId: 'ch-1',
      chapterSlug: 'number-system',
      nameEn: 'Number System',
      nameHi: 'संख्या प्रणाली',
      sectionCode: 'A',
      total: 10,
      attempted: 9,
      right: 8,
      wrong: 1,
      unattempted: 1,
      netMarks: 15.75,
      maxMarks: 20,
      accuracy: 88.9,
      status: 'strong',
    },
  ],
};

const sampleAttempt: ClientAttempt = {
  id: 'attempt-1',
  test_id: 'test-1',
  score: 120,
  accuracy: 85.5,
  correct: 62,
  wrong: 10,
  unattempted: 8,
  submitted_at: '2026-03-01T10:00:00.000Z',
  mock_tests: {
    slug: 'ssc-gd-mock-1',
    title_en: 'SSC GD Mock Test 01',
    title_hi: 'एसएससी जीडी मॉक टेस्ट 01',
    total_marks: 160,
    exam_id: 'exam-1',
    kind: 'full',
  },
  resultHref: '/result/ssc-gd-mock-1/',
  retakeHref: null,
  delta: 4.5,
};

describe('Shared accessible table helpers (DataTable & SortableTh)', () => {
  it('re-exports DataTable and SortableTh from both AccessibleTable and a11y barrel', () => {
    expect(BarrelDataTable).toBe(DataTable);
    expect(BarrelSortableTh).toBe(SortableTh);
  });

  it('renders a caption element and applies sr-only when captionVisuallyHidden is true', () => {
    const visibleHtml = renderToStaticMarkup(
      createElement(
        DataTable,
        { caption: 'Exam Pattern', className: 'site-table' },
        createElement('tbody', null, createElement('tr', null, createElement('td', null, 'Cell'))),
      ),
    );
    expect(visibleHtml).toContain('<caption>Exam Pattern</caption>');
    expect(visibleHtml).not.toContain('class="sr-only"');

    const hiddenHtml = renderToStaticMarkup(
      createElement(
        DataTable,
        { caption: 'Exam Pattern', captionVisuallyHidden: true, className: 'site-table' },
        createElement('tbody', null, createElement('tr', null, createElement('td', null, 'Cell'))),
      ),
    );
    expect(hiddenHtml).toContain('<caption class="sr-only">Exam Pattern</caption>');
  });

  it('renders SortableTh with scope="col", aria-sort, native button, and aria-hidden sort glyph', () => {
    const ascHtml = renderToStaticMarkup(
      createElement(
        'table',
        null,
        createElement(
          'thead',
          null,
          createElement(
            'tr',
            null,
            createElement(
              SortableTh,
              {
                sortDirection: 'ascending',
                onSort: () => {},
                indicatorId: 'sort-ind-accuracy',
              },
              'Accuracy',
            ),
            createElement(
              SortableTh,
              {
                sortDirection: 'none',
                onSort: () => {},
                indicatorId: 'sort-ind-total',
              },
              'Total',
            ),
          ),
        ),
      ),
    );

    expect(ascHtml).toContain('<th scope="col" aria-sort="ascending">');
    expect(ascHtml).toContain('<button type="button"');
    expect(ascHtml).toContain('<span id="sort-ind-accuracy" aria-hidden="true" class="text-[10px]">▲</span>');
    expect(ascHtml).toContain('<th scope="col" aria-sort="none">');
    expect(ascHtml).toContain('<span id="sort-ind-total" aria-hidden="true" class="text-[10px]"></span>');
  });
});

describe('ChapterTable migration and clean HTML export', () => {
  it('renders 8 SortableTh buttons with aria-sort, caption, and scope="row" cells', () => {
    const html = renderToStaticMarkup(
      createElement(ChapterTable, {
        lang: 'en',
        test: paper.test,
        result: sampleResult,
        sections: paper.sections,
        onToast: () => {},
      }),
    );

    expect(html).toContain('<caption class="sr-only">');
    const sortableHeaders = html.match(/<th scope="col" aria-sort="(ascending|descending|none)"/g) ?? [];
    expect(sortableHeaders).toHaveLength(8);
    expect(html).toContain('<th scope="col" aria-sort="ascending"');
    const headerButtons = html.match(/<th scope="col" aria-sort="[^"]+"[^>]*><button type="button"/g) ?? [];
    expect(headerButtons).toHaveLength(8);
    expect(html).toContain('<th scope="row"');
    expect(html).not.toMatch(/<th[^>]*tabindex="0"/);
  });

  it('unwraps nested header buttons in sanitizeCleanTableClone while preserving header text and scope', () => {
    const removedNodes: string[] = [];
    const replacedButtons: string[] = [];
    const removedAttrs: Array<[string, string]> = [];

    const textSpan = {
      attributes: [{ name: 'data-i18n' }],
      removeAttribute: (name: string) => removedAttrs.push(['span', name]),
    };
    const fakeButton = {
      childNodes: [textSpan],
      replaceWith: (...nodes: unknown[]) => {
        replacedButtons.push(`replaced:${nodes.length}`);
      },
    };
    const fakeTh = {
      attributes: [{ name: 'scope' }, { name: 'aria-sort' }, { name: 'class' }],
      removeAttribute: (name: string) => removedAttrs.push(['th', name]),
    };
    const fakeSortInd = {
      remove: () => removedNodes.push('sort-ind'),
    };
    const fakeTable = {
      attributes: [{ name: 'id' }, { name: 'class' }],
      removeAttribute: (name: string) => removedAttrs.push(['table', name]),
      querySelectorAll: (selector: string) => {
        if (selector === '.no-print, [id^="sort-ind-"]') return [fakeSortInd];
        if (selector === 'th button') return [fakeButton];
        if (selector === '*') return [fakeTh, textSpan];
        return [];
      },
    } as unknown as HTMLTableElement;

    sanitizeCleanTableClone(fakeTable);

    expect(removedNodes).toEqual(['sort-ind']);
    expect(replacedButtons).toEqual(['replaced:1']);
    expect(removedAttrs).not.toContainEqual(['th', 'scope']);
    expect(removedAttrs).toContainEqual(['th', 'aria-sort']);
    expect(removedAttrs).toContainEqual(['th', 'class']);
    expect(removedAttrs).toContainEqual(['table', 'id']);
  });
});

describe('Migrated data tables expose captions, thead, and header scopes', () => {
  it('AttemptsTable renders caption even when title is null and uses scope="row"', () => {
    const html = renderToStaticMarkup(
      createElement(AttemptsTable, {
        attempts: [sampleAttempt],
        lang: 'en',
        title: null,
      }),
    );

    expect(html).toContain('<caption class="sr-only">');
    expect(html).toContain('<th scope="col"');
    expect(html).toContain('<th scope="row"');
  });

  it('GraduateHubClient renders captions and scopes on overview and pattern tables', () => {
    const html = renderToStaticMarkup(
      createElement(GraduateHubClient, {
        shifts: [],
        mocks: [],
        years: [],
        featuredChapters: [],
        totalChapterCount: 0,
      }),
    );

    const captions = html.match(/<caption class="sr-only">[^<]+<\/caption>/g) ?? [];
    expect(captions.length).toBeGreaterThanOrEqual(2);
    expect(html).toContain('<th scope="col">');
    expect(html).toContain('<th scope="row"');
  });

  it('SscCglHubClient renders captions and scopes on overview and pattern tables', () => {
    const html = renderToStaticMarkup(
      createElement(SscCglHubClient, {
        shifts: [],
        sections: [],
      }),
    );

    const captions = html.match(/<caption class="sr-only">[^<]+<\/caption>/g) ?? [];
    expect(captions.length).toBeGreaterThanOrEqual(2);
    expect(html).toContain('<th scope="col">');
    expect(html).toContain('<th scope="row"');
  });

  it('GraduatePaperDetailClient renders caption, scope="col", and scope="row" on pattern tables', () => {
    const html = renderToStaticMarkup(
      createElement(GraduatePaperDetailClient, {
        kind: 'pyq',
        requestedLang: 'en',
        initialPreview: null,
        relatedShifts: [],
        relatedMocks: [],
        item: {
          track: 'graduate',
          baseSlug: 'cbt-1-2025-shift-1',
          stage: 'cbt1',
          year: '2025',
          dateIso: '2025-06-05',
          dateLabelEn: '5 June 2025',
          dateLabelHi: '5 जून 2025',
          shiftNumber: 1,
          enTest: null,
          hiTest: null,
          titleEn: 'RRB NTPC Shift 1',
          titleHi: 'आरआरबी एनटीपीसी शिफ्ट 1',
          fullTitleEn: 'RRB NTPC CBT 1 5 June 2025 Shift 1',
          fullTitleHi: 'आरआरबी एनटीपीसी CBT 1 5 जून 2025 शिफ्ट 1',
          totalQuestions: 100,
          totalMarks: 100,
          durationMin: 90,
        },
      }),
    );

    expect(html).toContain('<caption class="sr-only">');
    expect(html).toContain('<th scope="col">');
    expect(html).toContain('<th scope="row"');
  });

  it('UsageAnalytics and CatalogPages use DataTable with captions, thead, and scopes', () => {
    const usageSource = readFileSync(join(ROOT, 'src/app/admin/UsageAnalytics.tsx'), 'utf8');
    expect(usageSource).toContain("import { DataTable } from '@/components/AccessibleTable'");
    expect(usageSource).toContain('<DataTable caption={c.daily}');
    expect(usageSource).toContain('<DataTable caption={c.byExam}');
    expect(usageSource).toContain('<th scope="col">{c.date}</th>');
    expect(usageSource).toContain('<th scope="col" className="text-left">{c.exam}</th>');

    const catalogSource = readFileSync(join(ROOT, 'src/components/hub/CatalogPages.tsx'), 'utf8');
    expect(catalogSource).toContain("import { DataTable } from '@/components/AccessibleTable'");
    expect(catalogSource).toContain('<DataTable caption={c.pattern}');
    expect(catalogSource).toContain('<thead className="sr-only">');
    expect(catalogSource).toContain('<th scope="col">Section</th>');
    expect(catalogSource).toContain('<th scope="row" className="py-3">');
  });
});

describe('Non-text widgets accessibility (ScorecardStudio, Revision, CbtRunnerOverlay)', () => {
  it('ScorecardStudio canvas exposes role="img", dynamic aria-label, and fallback text', () => {
    const baseLabel = buildScorecardCanvasLabel({
      lang: 'en',
      test: paper.test,
      result: sampleResult,
    });
    expect(baseLabel).toContain(paper.test.titleEn);
    expect(baseLabel).toContain(`112.5/${paper.test.totalMarks}`);
    expect(baseLabel).toContain('82.4%');

    const profileLabel = buildScorecardCanvasLabel({
      lang: 'en',
      test: paper.test,
      result: sampleResult,
      name: 'Rahul Verma',
      state: 'Bihar',
      category: 'OBC',
    });
    expect(profileLabel).toContain('Rahul Verma, Bihar, OBC');

    const hiLabel = buildScorecardCanvasLabel({
      lang: 'hi',
      test: paper.test,
      result: sampleResult,
      name: 'राहुल',
    });
    expect(hiLabel).toContain(paper.test.titleHi);
    expect(hiLabel).toContain('राहुल');

    const html = renderToStaticMarkup(
      createElement(ScorecardStudio, {
        ref: null,
        authenticated: false,
        caption: 'My score',
        copyCaption: async () => {},
        onToast: () => {},
        lang: 'en',
        test: paper.test,
        result: sampleResult,
        sections: paper.sections,
      }),
    );
    expect(html).toContain('id="scorecard-canvas"');
    expect(html).toContain('role="img"');
    expect(html).toContain(`aria-label="${baseLabel}"`);
    expect(html).toContain(`>${baseLabel}</canvas>`);
  });

  it('Revision wires <progress> to the localized question counter via aria-labelledby', () => {
    const source = readFileSync(join(ROOT, 'src/components/Revision.tsx'), 'utf8');
    expect(source).toContain(
      '<p id="rev-progress-label" className="rev-meta">{c.question} {outcomes.length+1} / {queue.length}</p>',
    );
    expect(source).toContain(
      '<progress aria-labelledby="rev-progress-label" value={outcomes.length+1} max={queue.length}/>',
    );
  });

  it('CbtRunnerOverlay timer exposes role="timer", localized aria-label, aria-hidden emoji, and no aria-live on timer container', () => {
    const store = getCbtStore(`overlay-a11y-${crypto.randomUUID()}`);
    const firstQ = paper.questions[0];
    if (!firstQ) throw new Error('Expected fixture question');
    store.getState().startTest('hash-a11y', firstQ.id, 0);

    const renderTimer = (lang: 'en' | 'hi') =>
      renderToStaticMarkup(
        createElement(CbtRunnerOverlay, {
          store,
          hydrated: true,
          paper,
          activeQuestions: paper.questions,
          stage: 'runner',
          lang,
          partD: null,
          startedAt: store.getState().startedAt,
          clientAttemptUid: store.getState().clientAttemptUid,
          candidateName: null,
          isAuthenticated: false,
          onToggleLang: () => {},
        }),
      );

    const enHtml = renderTimer('en');
    const enTimerTag = enHtml.match(/<div role="timer"[^>]*>/)?.[0] ?? '';
    expect(enTimerTag).toContain('aria-label="Time remaining:');
    expect(enTimerTag).not.toContain('aria-live');
    expect(enHtml).toContain('<span aria-hidden="true">⏱</span>');
    expect(enHtml).toContain('<span class="sr-only" role="status" aria-live="polite">');

    const hiHtml = renderTimer('hi');
    const hiTimerTag = hiHtml.match(/<div role="timer"[^>]*>/)?.[0] ?? '';
    expect(hiTimerTag).toContain('aria-label="शेष समय:');
    expect(hiTimerTag).not.toContain('aria-live');
  });
});
