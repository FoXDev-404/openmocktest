import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import HomeRoute from '@/app/page';
import { homepageSnapshot } from '@/server/home-faq';
import { verifyFaqHtml } from '@/lib/faq-verification';
import { FaqSection } from '@/components/home/FaqSection';
import { initialLayout } from '@/lib/page-builder';

vi.mock('@/server/page-builder', () => ({ publishedLayout: async () => initialLayout('home') }));
vi.mock('@/server/home-faq', () => ({ homepageSnapshot: vi.fn() }));
vi.mock('@/components/home/HomePage', () => ({
  HomePage: (props: Parameters<typeof FaqSection>[0]) => createElement(FaqSection, props),
}));

const content = {
  questionEn: '1. Free & open?', answerEn: 'Yes, <free> and "open".',
  questionHi: 'क्या यह मुफ़्त है?', answerHi: 'हाँ, यह मुफ़्त है।',
};

describe('prerendered FAQ release verification', () => {
  it('checks the selected revision in HTML and structured data independently', async () => {
    vi.mocked(homepageSnapshot).mockResolvedValue({ id: 14, content });
    const html = renderToStaticMarkup(await HomeRoute());
    expect(verifyFaqHtml(html, 14, content)).toBe(true);
    expect(verifyFaqHtml(html, 13, content)).toBe(false);
    expect(verifyFaqHtml(html.replace(content.answerHi, 'other'), 14, content)).toBe(false);
    expect(verifyFaqHtml(html.replace('"@type":"FAQPage"', '"@type":"Article"'), 14, content)).toBe(false);
  });

  it('restores the original FAQ when the rollback targets the baseline', async () => {
    vi.mocked(homepageSnapshot).mockResolvedValue({ id: 15, content: null });
    const html = renderToStaticMarkup(await HomeRoute());
    expect(verifyFaqHtml(html, 15, null)).toBe(true);
    expect(html).not.toContain(content.answerHi);
  });
});
