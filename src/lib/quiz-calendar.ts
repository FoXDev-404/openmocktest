import { z } from 'zod';
import type { CatalogEvent, CatalogRole } from './catalog-admin';
import { addDaysIso, isIsoDate, scheduleDates } from './daily-quiz-schedule';

export const quizDay = z.string().refine(isIsoDate).refine(v => v >= '2000-01-01' && v < '2100-01-01');
export const quizQuery = z.strictObject({ date: quizDay.optional(), offset: z.int().min(0).max(10000).default(0) });
const selection = z.array(z.strictObject({ key: z.string().min(1).max(300), digest: z.string().regex(/^[a-f0-9]{64}$/) }))
  .length(3).refine(items => new Set(items.map(item => item.key)).size === 3);
export type QuizContent = { kind: 'quiz'; date: string; picks: z.infer<typeof selection> };
const command = z.strictObject({ date: quizDay, expected: z.uuid().nullable() });
export const quizCommand = z.discriminatedUnion('action', [
  command.extend({ action: z.literal('save'), picks: selection }),
  command.extend({ action: z.literal('return'), reason: z.string().trim().min(1).max(500) }),
  command.extend({ action: z.enum(['submit','approve','publish']) }),
]);
export type QuizAction = z.infer<typeof quizCommand>['action'];
export function quizActions(role: CatalogRole, actor: string, event?: Pick<CatalogEvent, 'authorId' | 'action'>): QuizAction[] {
  if (event?.action === 'publish') return [];
  const result: QuizAction[] = [];
  if (role === 'question_manager' || role === 'super_admin') {
    result.push('save');
    if (event?.action === 'save') result.push('submit');
  }
  if (role === 'reviewer' && event?.action === 'submit' && event.authorId !== actor) result.push('approve', 'return');
  if ((role === 'admin' || role === 'super_admin') && event?.action === 'approve') result.push('publish');
  return result;
}
export function quizMonth(date: string) {
  const first = date.slice(0, 7) + '-01';
  const days = scheduleDates(first, 31).filter(day => day.slice(0, 7) === first.slice(0, 7));
  return { days, first, last: addDaysIso(first, days.length - 1), weekday: new Date(first).getUTCDay() };
}
export const batchSize = 8;
