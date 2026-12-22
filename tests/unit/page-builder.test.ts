import { describe, expect, it } from 'vitest';
import { complete, initialLayout, layout, pageActions, type PageCard } from '@/lib/page-builder';

const card: PageCard = {
  type: 'card', id: crypto.randomUUID(), destination: 'dailyQuiz', centered: false, tone: 'blue',
  en: { title: 'Practice', body: '', button: 'Start' }, hi: { title: 'अभ्यास', body: '', button: 'शुरू करें' },
};

describe('page layouts', () => {
  const page = initialLayout('home');
  it('preserves built-ins exactly once and isolates dashboard sections', () => {
    expect(layout.parse({ ...page, blocks: [card, ...[...page.blocks].reverse()] }).blocks[0]).toEqual(card);
    for (const blocks of [page.blocks.slice(1), [...page.blocks, ...page.blocks], initialLayout('dashboard').blocks,
      [...page.blocks, card, card], [...page.blocks, { ...card, destination: 'javascript:alert(1)' }],
      [...page.blocks, { ...card, html: '<script>' }]]) {
      expect(layout.safeParse({ ...page, blocks }).success).toBe(false);
    }
  });
  it('requires paired translations and labels only for active buttons', () => {
    const hi = { ...card.hi, button: '' };
    expect(complete({ ...page, blocks: [...page.blocks, { ...card, hi }] })).toBe(false);
    expect(complete({ ...page, blocks: [...page.blocks, { ...card, hi, destination: 'none' }] })).toBe(true);
    expect(complete({ ...page, blocks: [...page.blocks, { ...card, hi: { ...card.hi, body: 'विवरण' } }] })).toBe(false);
  });
  it('requires independent review before publishing', () => {
    const event = { action: 'submit' as const, authorId: 'writer' };
    expect(pageActions('reviewer', 'writer', event)).toEqual([]);
    expect(pageActions('reviewer', 'other', event)).toEqual(['approve','return']);
    expect(pageActions('super_admin', 'owner', event)).not.toContain('publish');
    expect(pageActions('question_manager', 'manager', event)).toEqual([]);
  });
});
