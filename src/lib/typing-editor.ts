import { z } from 'zod';

export const passageLanguage = z.enum(['en', 'hi']);
export const passageText = z.string().trim().normalize('NFC').min(1).max(2000)
  .refine(text => !/[\p{Cc}\p{Cf}<>]/u.test(text.replaceAll('\n', '')) && /[\p{L}\p{N}]/u.test(text));
export const passageFields = z.strictObject({
  text: passageText, difficulty: z.literal([1, 2, 3]),
});
export type PassageFields = z.infer<typeof passageFields>;
export type PassageContent = { kind: 'typing'; lang: z.infer<typeof passageLanguage>; passage: PassageFields };
const base = z.strictObject({ lang: passageLanguage, expected: z.uuid().nullable() });
export const passageCommand = z.discriminatedUnion('action', [
  base.extend({ action: z.literal('save'), passage: passageFields }),
  base.extend({ action: z.literal('return'), reason: z.string().trim().min(1).max(500) }),
  base.extend({ action: z.enum(['submit', 'approve', 'publish']) }),
]);
export type PassageCommand = z.infer<typeof passageCommand>;
