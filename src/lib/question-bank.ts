import { z } from 'zod';
import { datasetQuestion, r2Host, validateDataset } from './validators/dataset';

export const bankQuestion = datasetQuestion.extend({
  external_id: z.string().trim().min(1).max(250),
  section: datasetQuestion.shape.section.optional(),
  source: datasetQuestion.shape.source.default(null),
}).superRefine((item, ctx) => {
  if (!item.text.en && !item.text.hi) ctx.addIssue({ code: 'custom', path: ['text'], message: 'Missing question' });
  for (const lang of ['en', 'hi'] as const) {
    if (!!item.text[lang] !== !!item.options[lang] ||
        (item.part_d_variant === (lang === 'hi' ? 'hindi' : 'english') && !item.text[lang])) {
      ctx.addIssue({ code: 'custom', path: ['options', lang], message: 'Incomplete translation' });
    }
  }
  if (item.image_url && URL.canParse(item.image_url)) {
    const url = new URL(item.image_url);
    if (url.host !== r2Host(process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL) || url.username || url.password) {
      ctx.addIssue({ code: 'custom', path: ['image_url'], message: 'Invalid image host' });
    }
  }
});
export type BankQuestion = z.infer<typeof bankQuestion>;
export type QuestionContent = { kind: 'question'; id: string; question: BankQuestion; reportId?: string; needsEdit?: boolean };
export const bankFilter = z.strictObject({
  query: z.string().trim().max(250), chapter: z.string().max(250),
  state: z.enum(['all', 'save', 'submit', 'approve', 'return', 'published']),
  page: z.int().min(0).max(100000),
});
export type BankFilter = z.infer<typeof bankFilter>;
const target = z.strictObject({ id: z.uuid(), expected: z.uuid().nullable(), baseline: z.string().max(64) });
export const bankCommand = z.discriminatedUnion('action', [
  target.extend({ action: z.literal('save'), question: bankQuestion }),
  target.extend({ action: z.literal('return'), reason: z.string().trim().min(1).max(500) }),
  target.extend({ action: z.enum(['submit', 'approve', 'direct', 'publish']) }),
]);
export type BankCommand = z.infer<typeof bankCommand>;

export function parseQuestionFile(input: unknown) {
  if (!Array.isArray(input)) {
    const file = validateDataset(input, process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL);
    if (!file.success) return file;
    input = file.data.questions;
  }
  return z.array(bankQuestion).min(1).max(250).superRefine((rows, ctx) => {
    const seen = new Set<string>();
    rows.forEach((row, index) => {
      if (seen.has(row.external_id)) {
        ctx.addIssue({ code: 'custom', path: [index, 'external_id'], message: 'Duplicate ID' });
      }
      seen.add(row.external_id);
    });
  }).safeParse(input);
}
