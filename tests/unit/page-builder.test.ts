import { describe, expect, it } from 'vitest';
import { withPageSeo } from '@/lib/page-seo';
import { EXAM_HUBS } from '@/config/exams';
import { hubPage, pageName, profileTabs, complete, initialLayout, layout, pageActions, type PageCard } from '@/lib/page-builder';

const card: PageCard = {
  type: 'card', id: crypto.randomUUID(), destination: 'dailyQuiz', centered: false, tone: 'blue',
  en: { title: 'Practice', body: '', button: 'Start' }, hi: { title: 'अभ्यास', body: '', button: 'शुरू करें' },
};

describe('page layouts', () => {
  const page = initialLayout('home');
  it('restricts each analysis page to its own required live sections', () => {
    for (const page of ['result', 'report'] as const) {
      const value = initialLayout(page);
      value.blocks.reverse();
      expect(layout.parse(value)).toEqual(value);
      for (const override of [{ blocks: value.blocks.slice(1) }, { blocks: [...value.blocks, card] },
        { blocks: initialLayout(page === 'result' ? 'report' : 'result').blocks },
        { seo: { title: 'Title', description: 'Description' } }, { score: 100 }, { solutions: [] }]) {
        expect(layout.safeParse({ ...value, ...override }).success).toBe(false);
      }
    }
  });
  it('preserves profile tabs and prevents account content or styles leaking into other layouts', () => {
    const settings = initialLayout('profileSettings');
    settings.blocks.reverse();
    const studentStyle = { compact: true, accent: true };
    expect(profileTabs(layout.parse({ ...settings, studentStyle }))).toEqual(['appearance', 'notifications', 'exam-preferences', 'profile']);
    expect(layout.safeParse({ ...initialLayout('dashboard'), studentStyle }).success).toBe(true);
    expect(layout.safeParse({ ...page, studentStyle }).success).toBe(false);
    for (const override of [{ blocks: settings.blocks.slice(1) }, { blocks: [...settings.blocks, card] },
      { blocks: initialLayout('dashboard').blocks }, { studentStyle: { ...studentStyle, role: 'admin' } },
      { seo: { title: 'Title', description: 'Description' } }]) {
      expect(layout.safeParse({ ...settings, ...override }).success).toBe(false);
    }
  });
  it('limits login to the two required panels and approved colors', () => {
    const login = initialLayout('login');
    login.blocks.reverse();
    expect(layout.safeParse({ ...login, loginTheme: 'ocean' }).success).toBe(true);
    for (const override of [{ blocks: login.blocks.slice(1) }, { blocks: [...login.blocks, card] },
      { loginTheme: 'custom' }, { seo: { title: 'Title', description: 'Description' } }]) {
      expect(layout.safeParse({ ...login, ...override }).success).toBe(false);
    }
    expect(layout.safeParse({ ...page, loginTheme: 'ocean' }).success).toBe(false);
  });
  it('isolates configured exam hubs and keeps both built-ins mandatory', () => {
    for (const hub of EXAM_HUBS) {
      const current = initialLayout(hubPage(hub.id));
      expect(layout.parse(current)).toEqual(current);
      expect(layout.safeParse({ ...current, blocks: current.blocks.slice(1) }).success).toBe(false);
      expect(layout.safeParse({ ...current, blocks: page.blocks }).success).toBe(false);
    }
    expect(pageName.safeParse('hub:unknown').success).toBe(false);
    expect(pageName.safeParse('hub:ssc-gd/attempt/').success).toBe(false);
  });
  it('requires a complete bilingual homepage hero and protects private metadata', () => {
    const en = { badge: 'Free', heading: 'Practice', highlight: 'Today', intro: 'Start here', searchButton: 'Find' };
    const hi = { badge: 'मुफ़्त', heading: 'अभ्यास', highlight: 'आज', intro: 'यहाँ शुरू करें', searchButton: 'खोजें' };
    expect(complete(layout.parse({ ...page, hero: { en, hi } }))).toBe(true);
    expect(complete(layout.parse({ ...page, hero: { en, hi: { ...hi, heading: '  ' } } }))).toBe(false);
    expect(layout.safeParse({ ...initialLayout('dailyQuiz'), hero: { en, hi } }).success).toBe(false);
    expect(layout.safeParse({ ...initialLayout('dashboard'), seo: { title: 'Title', description: 'Desc' } }).success).toBe(false);
    expect(layout.safeParse({ ...page, seo: { title: 'Title', description: 'Desc', canonical: '/other/' } }).success).toBe(false);
    expect(complete(layout.parse({ ...page, seo: { title: 'Title', description: '' } }))).toBe(false);
  });
  it('applies reviewed titles and descriptions without changing canonical, robots or images', () => {
    const base = { alternates: { canonical: '/ssc-gd/' }, robots: { index: false, follow: true },
      openGraph: { url: '/ssc-gd/', images: ['/cover.png'] } };
    const seo = { title: 'Reviewed title', description: 'Reviewed description' };
    expect(withPageSeo(base)).toBe(base);
    expect(withPageSeo(base, seo)).toMatchObject({ ...base, title: { absolute: seo.title }, description: seo.description,
      openGraph: { ...base.openGraph, ...seo }, twitter: seo });
  });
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
