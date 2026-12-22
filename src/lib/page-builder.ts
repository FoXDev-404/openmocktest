import { PROFILE_TABS, type ProfileTab } from './profile';
import { EXAM_HUBS } from '@/config/exams';
import { cardImage } from './page-media';
import { z } from 'zod';
import type { CatalogEvent, CatalogRole } from './catalog-admin';

export const hubPage = (slug: string) => `hub:${slug}` as const;
export const hubNames = new Map(EXAM_HUBS.map(hub => [hubPage(hub.id), hub.name]));
export const pageName = z.enum(['home', 'dashboard', 'profileSettings', 'result', 'report', 'login', 'dailyQuiz', 'typingTool', ...hubNames.keys()]);
export type PageName = z.infer<typeof pageName>;
export function isHub(page: PageName): page is ReturnType<typeof hubPage> {
  return page.startsWith('hub:');
}
export function isDynamicPage(page: PageName) {
  return isStudentPage(page) || page === 'login';
}
export function isStudentPage(page: PageName) {
  return page === 'dashboard' || page === 'profileSettings' || isAnalysisPage(page);
}
export function isAnalysisPage(page: PageName) {
  return page === 'result' || page === 'report';
}
export function allowsCards(page: PageName) {
  return !isDynamicPage(page) || page === 'dashboard';
}
const slots = {
  result: ['chapterTable', 'diagnostics', 'questionReview'],
  report: ['reportSummary', 'chapterTable', 'diagnostics'],
  profileSettings: PROFILE_TABS,
  login: ['loginBenefits', 'loginAccess'],
  hub: ['hubPapers', 'hubInfo'],
  home: ['exams', 'benefits', 'tools', 'community'],
  dailyQuiz: ['quizWidget', 'guide'],
  typingTool: ['typingWidget', 'guide'],
  dashboard: ['target', 'stats', 'performance', 'practice'],
} as const;
export type Slot = typeof slots[keyof typeof slots][number];
export function pageSlots(page: PageName): readonly Slot[] {
  return isHub(page) ? slots.hub : slots[page];
}
const heroText = z.strictObject({
  badge: z.string().trim().max(80), heading: z.string().trim().max(80),
  highlight: z.string().trim().max(60), intro: z.string().trim().max(300),
  searchButton: z.string().trim().max(24),
});
const hero = z.strictObject({ en: heroText, hi: heroText });
const seo = z.strictObject({ title: z.string().trim().max(90), description: z.string().trim().max(200) });
export type HeroCopy = z.infer<typeof hero>;
export type PageSeo = z.infer<typeof seo>;
export const destinations = ['none', 'mockTests', 'dailyQuiz', 'typingTool', 'revision', 'dashboard'] as const;
export const tones = ['white', 'blue', 'navy'] as const;
const translation = z.strictObject({
  title: z.string().trim().max(100), body: z.string().trim().max(600), button: z.string().trim().max(48),
});
const card = z.strictObject({
  type: z.literal('card'), id: z.uuid(), en: translation, hi: translation,
  image: cardImage.optional(), expandable: z.boolean().optional(),
  tone: z.enum(tones), destination: z.enum(destinations), centered: z.boolean(),
});
export type PageCard = z.infer<typeof card>;
export const layout = z.strictObject({
  studentStyle: z.strictObject({ compact: z.boolean(), accent: z.boolean() }).optional(),
  page: pageName, loginTheme: z.enum(['classic', 'ocean']).optional(), hero: hero.optional(), seo: seo.optional(),
  blocks: z.array(z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('section'), id: z.enum([...slots.result, ...slots.report, ...slots.profileSettings, ...slots.login, ...slots.home, ...slots.dashboard, ...slots.dailyQuiz, ...slots.typingTool, ...slots.hub]) }), card,
  ])).max(12),
}).refine(({ page, blocks, seo, hero, loginTheme, studentStyle }) => {
  if (!isStudentPage(page) && studentStyle) return false;
  if (page !== 'login' && loginTheme) return false;
  if (!allowsCards(page) && blocks.some(block => block.type !== 'section')) return false;
  if ((page !== 'home' && hero) || (isDynamicPage(page) && seo)) return false;
  const ids = new Set(blocks.map(b => b.id));
  const allowed = new Set<Slot>(pageSlots(page));
  return blocks.length <= allowed.size + 8 && ids.size === blocks.length && pageSlots(page).every(id => ids.has(id)) &&
    blocks.every(block => block.type === 'card' || allowed.has(block.id));
});
export type Layout = z.infer<typeof layout>;
export function profileTabs(value?: Layout): readonly ProfileTab[] {
  if (value?.page !== 'profileSettings') return PROFILE_TABS;
  return value.blocks.flatMap(block => PROFILE_TABS.filter(tab => tab === block.id));
}

export function studentClasses(style?: Layout['studentStyle']) {
  const spacing = style?.compact ? 'space-y-3' : 'space-y-6';
  return spacing + (style?.accent ? ' [&_.site-card]:border-l-4 [&_.site-card]:border-l-blue-600' : '');
}

export type PageContent = { kind: 'page'; layout: Layout };
export function initialLayout(page: PageName): Layout {
  return { page, blocks: pageSlots(page).map(id => ({ type: 'section', id })) };
}
export function complete(value: Layout) {
  if (value.seo && (!value.seo.title.trim() || !value.seo.description.trim())) return false;
  if (value.hero && Object.values(value.hero).some(copy => Object.values(copy).some(field => !field.trim()))) return false;
  return value.blocks.every(b => {
    if (b.type === 'section') return true;
    if (b.image && (!b.image.en.trim() || !b.image.hi.trim())) return false;
    if (!!b.en.body.trim() !== !!b.hi.body.trim() || (b.expandable && !b.en.body.trim())) return false;
    return [b.en, b.hi].every(t => t.title.trim() && (b.destination === 'none' || t.button.trim()));
  });
}
const base = z.strictObject({ page: pageName, expected: z.uuid().nullable() });
export const pageCommand = z.discriminatedUnion('action', [
  base.extend({ action: z.literal('save'), layout }),
  base.extend({ action: z.literal('return'), reason: z.string().trim().min(1).max(500) }),
  base.extend({ action: z.enum(['submit', 'approve', 'publish']) }),
]);
export type PageCommand = z.infer<typeof pageCommand>;
export function pageActions(role: CatalogRole, actor: string, current?: Pick<CatalogEvent, 'action' | 'authorId'>) {
  const actions: PageCommand['action'][] = [];
  if (role === 'content_editor' || role === 'super_admin') {
    actions.push('save');
    if (current?.action === 'save') actions.push('submit');
  }
  if (role === 'reviewer' && current?.action === 'submit' && current.authorId !== actor) actions.push('approve', 'return');
  if ((role === 'admin' || role === 'super_admin') && current?.action === 'approve') actions.push('publish');
  return actions;
}
