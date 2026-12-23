import { z } from 'zod';
import type { catalogEvents, staffRole } from '@/db/schema';

export const subjects = ['reasoning', 'gk', 'maths', 'english', 'hindi', 'science'] as const;
export const groups = ['SSC', 'Railways', 'Police', 'Banking'] as const;
export const codes = ['A', 'B', 'C', 'D'] as const;
export const kinds = ['exam', 'section', 'chapter'] as const;
const label = z.string().trim().min(1).max(180);
const slug = z.string().max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const common = z.strictObject({
  id: z.uuid(), nameEn: label, nameHi: label, sortOrder: z.int().min(0).max(1000000),
});
const marks = z.string().regex(/^\d{1,2}(?:\.\d{1,2})?$/);
const subjectKey = z.enum(subjects);
const topics = z.string().trim().min(1).max(5000);
export const catalogEntry = z.discriminatedUnion('kind', [
  common.extend({
    kind: z.literal('exam'), slug, groupName: z.enum(groups), isActive: z.boolean(),
    defaultDurationSec: z.int().min(1).max(86400),
    defaultMarksCorrect: marks.refine(value => Number(value) > 0), defaultMarksWrong: marks,
  }),
  common.extend({
    kind: z.literal('section'), examId: z.uuid(), code: z.enum(codes), subjectKey,
    topicsEn: topics, topicsHi: topics, questionCount: z.int().min(1).max(1000),
  }),
  common.extend({ kind: z.literal('chapter'), slug, subjectKey }),
]);

const base = z.strictObject({ id: z.uuid(), expected: z.uuid().nullable(), baseline: z.string().max(64) });
export const catalogCommand = z.discriminatedUnion('action', [
  base.extend({ action: z.literal('save'), content: catalogEntry }),
  base.extend({ action: z.literal('return'), reason: z.string().trim().min(1).max(500) }),
  base.extend({ action: z.enum(['submit', 'approve', 'publish', 'direct']) }),
]);
export type CatalogEntry = z.infer<typeof catalogEntry>;
export type CatalogCommand = z.infer<typeof catalogCommand>;
export type CatalogEvent = typeof catalogEvents.$inferSelect;
export type CatalogRole = typeof staffRole.enumValues[number];
export type CatalogStatus = 'saved' | 'invalid' | 'forbidden' | 'conflict' | 'failed' | 'cache';

export function allowedCatalogActions(role: CatalogRole, actor: string, event?: Pick<CatalogEvent, 'action' | 'authorId'>) {
  const owner = role === 'super_admin';
  const editor = owner || role === 'question_manager';
  const actions: CatalogCommand['action'][] = editor ? ['save'] : [];
  if (!event) return actions;
  if (editor && event.action === 'save') actions.push('submit');
  if (role === 'reviewer' && event.action === 'submit' && event.authorId !== actor) actions.push('approve', 'return');
  if ((owner || role === 'admin') && event.action === 'approve') actions.push('publish');
  if (owner && ['save', 'submit', 'return'].includes(event.action)) actions.push('direct');
  return actions;
}
