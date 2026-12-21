import { z } from 'zod';
import type { faqEvents, staffRole } from '@/db/schema';

export const faqKey = 'home-free-tests';
export type FaqEvent = typeof faqEvents.$inferSelect;
type StaffRole = typeof staffRole.enumValues[number];
const question = z.string().trim().max(300);
const answer = z.string().trim().max(2000);
const content = z.strictObject({
  questionEn: question, answerEn: answer, questionHi: question, answerHi: answer,
}).refine(value => Object.values(value).some(Boolean));
export type FaqContent = z.infer<typeof content>;

const command = z.strictObject({ expected: z.uuid().nullable() });
export const faqCommand = z.discriminatedUnion('action', [
  command.extend({ action: z.literal('save'), content }),
  command.extend({ action: z.literal('return'), reason: z.string().trim().min(1).max(500) }),
  command.extend({ action: z.enum(['submit', 'approve', 'publish', 'direct']) }),
]);
export type FaqCommand = z.infer<typeof faqCommand>;
export type FaqResult = 'saved' | 'conflict' | 'invalid' | 'forbidden' | 'failed' | 'busy';

export function allowedFaqActions(
  role: StaffRole, userId: string, current?: FaqEvent,
): FaqCommand['action'][] {
  const owner = role === 'super_admin';
  const editor = role === 'content_editor' || owner;
  const actions: FaqCommand['action'][] = editor ? ['save'] : [];
  if (!current || !Object.values(current.content).every(Boolean)) return actions;
  if (current.action === 'save' && editor) actions.push('submit');
  if (current.action === 'submit' && role === 'reviewer' && userId !== current.authorId) {
    actions.push('approve', 'return');
  }
  if (current.action === 'approve' && (role === 'admin' || owner)) actions.push('publish');
  if (owner && ['save', 'submit', 'return'].includes(current.action)) actions.push('direct');
  return actions;
}
