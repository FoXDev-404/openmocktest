import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AnswerStatusBadge,
  CBT_PALETTE_VISUALS,
  CalendarStatusCue,
  CbtPaletteMarker,
  LiveStatusRegion,
  PaperPreviewStatusTile,
  calendarDaySurfaceClass,
  cbtPaletteSurfaceClass,
  type CalendarDayStatus,
} from '@/components/status/StatusIndicators';
import { CbtBlueprintLanding } from '@/components/cbt/CbtBlueprintLanding';
import { CbtRunnerOverlay } from '@/components/cbt/CbtRunnerOverlay';
import { PaperPreview } from '@/app/admin/PaperPreview';
import type { PaletteStatus } from '@/lib/cbt';
import { getCbtStore } from '@/store/useCbtStore';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/rrb-ntpc-graduate/mock-test/set-1/',
}));

const ALL_PALETTE_STATUSES: PaletteStatus[] = [
  'answered',
  'not_answered',
  'not_visited',
  'marked',
  'answered_marked',
];

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '');
}

describe('Shared accessible status indicators and live region primitives', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps all 5 CBT palette statuses to distinct non-color icons and border/shape cues', () => {
    const iconNames = new Set(ALL_PALETTE_STATUSES.map((status) => CBT_PALETTE_VISUALS[status].iconName));
    expect(iconNames.size).toBe(5);

    expect(CBT_PALETTE_VISUALS.not_answered.surfaceClass).toContain('border-dashed');
    expect(CBT_PALETTE_VISUALS.not_visited.surfaceClass).toContain('border-dotted');
    expect(CBT_PALETTE_VISUALS.marked.shapeClass).toBe('rounded-full');
    expect(CBT_PALETTE_VISUALS.answered_marked.shapeClass).toBe('rounded-full');
    expect(CBT_PALETTE_VISUALS.answered_marked.surfaceClass).toContain('ring-2');

    for (const status of ALL_PALETTE_STATUSES) {
      const legendHtml = renderToStaticMarkup(
        createElement(CbtPaletteMarker, { status, value: 3, size: 'legend', id: `leg-${status}` }),
      );
      expect(legendHtml).toContain(`data-palette-status="${status}"`);
      expect(legendHtml).toContain(`data-status-icon="${CBT_PALETTE_VISUALS[status].iconName}"`);
      expect(legendHtml).toContain('aria-hidden="true"');
      // Legend badge text content stays strictly numeric for E2E selectors like #leg-ans
      expect(stripTags(legendHtml)).toBe('3');

      const tileClass = cbtPaletteSurfaceClass(status, status === 'answered');
      expect(tileClass).toContain('min-h-[44px]');
      expect(tileClass).toContain(CBT_PALETTE_VISUALS[status].shapeClass);
    }
  });

  it('renders identical 5-state palette markers in CbtRunnerOverlay and CbtBlueprintLanding', () => {
    const paper = buildAttemptPaperPayload('en');
    const firstQ = paper.questions[0];
    if (!firstQ) throw new Error('Expected fixture question');
    const store = getCbtStore(`status-parity-${crypto.randomUUID()}`);
    store.getState().startTest('hash-status', firstQ.id, 0);
    store.getState().selectOption(firstQ.id, 1);

    const runnerHtml = renderToStaticMarkup(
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

    for (const id of ['leg-ans', 'leg-notans', 'leg-notvis', 'leg-mark', 'leg-ansmark']) {
      expect(runnerHtml).toContain(`id="${id}"`);
    }
    expect(runnerHtml).toContain('id="cbt-palette"');

    for (const status of ALL_PALETTE_STATUSES) {
      const expectedIcon = `data-status-icon="${CBT_PALETTE_VISUALS[status].iconName}"`;
      expect(runnerHtml).toContain(`data-palette-status="${status}"`);
      expect(runnerHtml).toContain(expectedIcon);
      expect(blueprintHtml).toContain(`data-palette-status="${status}"`);
      expect(blueprintHtml).toContain(expectedIcon);
    }
  });

  it('renders bilingual AnswerStatusBadge with icon and text for correct and incorrect states', () => {
    const enCorrect = renderToStaticMarkup(
      createElement(AnswerStatusBadge, { status: 'correct', lang: 'en' }),
    );
    expect(enCorrect).toContain('Correct');
    expect(enCorrect).toContain('aria-hidden="true"');
    expect(enCorrect).toContain('data-answer-status="correct"');

    const enIncorrect = renderToStaticMarkup(
      createElement(AnswerStatusBadge, { status: 'incorrect', lang: 'en' }),
    );
    expect(enIncorrect).toContain('Incorrect');
    expect(enIncorrect).toContain('border-dashed');
    expect(enIncorrect).toContain('data-answer-status="incorrect"');

    const hiCorrect = renderToStaticMarkup(
      createElement(AnswerStatusBadge, { status: 'correct', lang: 'hi' }),
    );
    expect(hiCorrect).toContain('सही');

    const hiIncorrect = renderToStaticMarkup(
      createElement(AnswerStatusBadge, { status: 'incorrect', lang: 'hi' }),
    );
    expect(hiIncorrect).toContain('गलत');
  });

  it('keeps LiveStatusRegion mounted with role="status", aria-live="polite", and sr-only when inactive', () => {
    const inactiveHtml = renderToStaticMarkup(
      createElement(LiveStatusRegion, {
        id: 'dailyQFeedback',
        active: false,
        tone: 'neutral',
      }),
    );
    expect(inactiveHtml).toContain('id="dailyQFeedback"');
    expect(inactiveHtml).toContain('role="status"');
    expect(inactiveHtml).toContain('aria-live="polite"');
    expect(inactiveHtml).toContain('aria-atomic="true"');
    expect(inactiveHtml).toContain('class="sr-only"');
    expect(inactiveHtml).not.toContain('hidden');

    const activeHtml = renderToStaticMarkup(
      createElement(
        LiveStatusRegion,
        {
          id: 'dailyQFeedback',
          active: true,
          tone: 'warning',
        },
        'Incorrect. Correct answer: Option B.',
      ),
    );
    expect(activeHtml).toContain('role="status"');
    expect(activeHtml).toContain('Incorrect. Correct answer: Option B.');
    expect(activeHtml).not.toContain('sr-only');
  });

  it('renders PaperPreview question tiles with localized aria-label and non-color icons', () => {
    const answeredTile = renderToStaticMarkup(
      createElement(PaperPreviewStatusTile, {
        questionNumber: 2,
        questionLabel: 'Question',
        answered: true,
        current: false,
        lang: 'en',
        onClick: () => {},
      }),
    );
    expect(answeredTile).toContain('aria-label="Question 2, Answered"');
    expect(answeredTile).toContain('data-status-icon="check"');
    expect(answeredTile).toContain('aria-hidden="true"');

    const hiUnanswered = renderToStaticMarkup(
      createElement(PaperPreviewStatusTile, {
        questionNumber: 1,
        questionLabel: 'प्रश्न',
        answered: false,
        current: true,
        lang: 'hi',
        onClick: () => {},
      }),
    );
    expect(hiUnanswered).toContain('aria-label="प्रश्न 1, उत्तर नहीं दिया"');
    expect(hiUnanswered).toContain('aria-current="step"');
    expect(hiUnanswered).toContain('data-status-icon="circle"');

    const baseQuestion = buildAttemptPaperPayload('en').questions[0];
    if (!baseQuestion) throw new Error('Expected fixture question');

    const previewHtml = renderToStaticMarkup(
      createElement(PaperPreview, {
        lang: 'en',
        close: () => {},
        paper: {
          kind: 'paper',
          id: '00000000-0000-4000-8000-000000000001',
          examId: '00000000-0000-4000-8000-000000000002',
          paperKind: 'full',
          slug: 'preview-test',
          setSlug: 'set-1',
          titleEn: 'Preview Mock',
          titleHi: 'पूर्वावलोकन मॉक',
          language: 'en',
          durationSec: 3600,
          marksCorrect: '2',
          marksWrong: '0.5',
          sourceLabel: '',
          sections: [
            {
              sectionId: '00000000-0000-4000-8000-000000000003',
              ids: [baseQuestion.id],
            },
          ],
        },
        items: [
          {
            ...baseQuestion,
            chapter: 'polity',
            subject: 'gk',
          },
        ],
      }),
    );
    expect(previewHtml).toContain('aria-label="Question 1, Not answered"');
    expect(previewHtml).toContain('data-preview-status="unanswered"');
    expect(previewHtml).toContain('data-status-icon="circle"');
  });

  it('renders QuizCalendar status icons visibly across all viewports while hiding full text below lg', () => {
    const statuses: CalendarDayStatus[] = ['scheduled', 'pending', 'past', 'empty'];
    const icons = new Set<string>();

    for (const status of statuses) {
      const cueHtml = renderToStaticMarkup(
        createElement(CalendarStatusCue, { status, label: status }),
      );
      const match = cueHtml.match(/data-status-icon="([^"]+)"/);
      expect(match).not.toBeNull();
      if (match?.[1]) icons.add(match[1]);
      expect(cueHtml).toContain('aria-hidden="true"');
      // Full text label is only shown at lg+, while the icon stays visible on narrow screens
      expect(cueHtml).toContain('class="hidden break-words lg:inline"');

      const surface = calendarDaySurfaceClass(status, false);
      expect(surface).toContain('min-h-11');
    }

    expect(icons.size).toBe(4);
    expect(calendarDaySurfaceClass('pending', false)).toContain('border-dashed');
    expect(calendarDaySurfaceClass('empty', false)).toContain('border-dotted');
  });
});
