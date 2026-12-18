import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HomeHeader } from '@/components/home/HomeHeader';
import { PracticeTools } from '@/components/home/PracticeTools';
import { TypingWidget } from '@/components/home/TypingWidget';
import { ROUTES } from '@/config/routes';

vi.mock('@/components/home/usePractice', () => ({
  usePractice: () => ({
    data: {
      counts: {},
      passage: {
        id: '00000000-0000-4000-8000-000000000001',
        text: 'Consistent daily practice builds speed.',
      },
    },
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  saveIfSignedIn: vi.fn(),
}));

describe('homepage practice tools & full-width typing workbench', () => {
  it('removes the Daily Quiz card and renders the full-width 12-column typing workbench', () => {
    const html = renderToStaticMarkup(createElement(PracticeTools));
    expect(html).not.toContain('id="daily-quiz"');
    expect(html).not.toContain('Daily 3-Question Rapid Quiz');
    expect(html).not.toContain('3 rapid-fire questions');
    expect(html).toContain('id="typing"');
    expect(html).toContain('lg:grid-cols-12');
    expect(html).toContain('id="typingWpm"');
    expect(html).toContain('id="typingAccuracy"');
    expect(html).toContain('id="typingTimer"');
    expect(html).toContain('id="typingPassageDisplay"');
    expect(html).toContain('id="typingInputArea"');
    expect(html).toContain('SSC CGL / CHSL');
    expect(html).toContain('RRB NTPC');
    expect(html).toContain('Backspaces');
  });

  it('supports duration selector and scoring methodology in standalone mode', () => {
    const html = renderToStaticMarkup(createElement(TypingWidget, { standalone: true }));
    expect(html).toContain('id="typingDuration"');
    expect(html).toContain('Five characters count as one word.');
    expect(html).toContain(`href="${ROUTES.home}"`);
  });

  it('routes Daily Challenge in HomeHeader directly to /daily-quiz/ instead of a dead #daily-quiz anchor', () => {
    const html = renderToStaticMarkup(createElement(HomeHeader, { onOpenPalette: () => {} }));
    expect(html).not.toContain('href="#daily-quiz"');
    expect(html.match(/href="\/daily-quiz\/?"/g)).toHaveLength(2);
  });
});
