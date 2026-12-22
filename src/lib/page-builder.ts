import { cardImage } from './page-media';
import { z } from 'zod';
import type { CatalogEvent, CatalogRole } from './catalog-admin';

export const pageName = z.enum(['home', 'dashboard', 'dailyQuiz', 'typingTool']);
export type PageName = z.infer<typeof pageName>;
export const slots = {
  home: ['exams', 'benefits', 'tools', 'community'],
  dailyQuiz: ['quizWidget', 'guide'],
  typingTool: ['typingWidget', 'guide'],
  dashboard: ['target', 'stats', 'performance', 'practice'],
} as const;
export type Slot = typeof slots[PageName][number];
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
  page: pageName,
  blocks: z.array(z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('section'), id: z.enum([...slots.home, ...slots.dashboard, ...slots.dailyQuiz, ...slots.typingTool]) }), card,
  ])).max(12),
}).refine(({ page, blocks }) => {
  const ids = new Set(blocks.map(b => b.id));
  const allowed = new Set<Slot>(slots[page]);
  return blocks.length <= allowed.size + 8 && ids.size === blocks.length && slots[page].every(id => ids.has(id)) &&
    blocks.every(block => block.type === 'card' || allowed.has(block.id));
});
export type Layout = z.infer<typeof layout>;
export type PageContent = { kind: 'page'; layout: Layout };
export function initialLayout(page: PageName): Layout {
  return { page, blocks: slots[page].map(id => ({ type: 'section', id })) };
}
export function complete(value: Layout) {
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
