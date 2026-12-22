import { z } from 'zod';
import type { PublicQuestion, SubjectKey } from '@/types/domain';

export const paperKinds = ['full', 'subject', 'pyq_shift', 'pyq_subject', 'pyq_chapter'] as const;
const label = z.string().trim().min(1).max(250);
const slug = z.string().max(250).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const paperDraft = z.strictObject({
  kind: z.literal('paper'), id: z.uuid(), examId: z.uuid(), paperKind: z.enum(paperKinds),
  slug, setSlug: slug, titleEn: label, titleHi: label, sourceLabel: z.string().trim().max(300),
  durationSec: z.int().min(1).max(86400), language: z.enum(['en', 'hi']).nullable(),
  marksCorrect: z.string().regex(/^\d{1,2}(?:\.\d{1,2})?$/).refine(value => Number(value) > 0),
  marksWrong: z.string().regex(/^\d{1,2}(?:\.\d{1,10})?$/),
  sections: z.array(z.strictObject({ sectionId: z.uuid(), ids: z.array(z.uuid()).max(1000) })).min(1).max(4),
}).refine(paper => {
  const ids = paper.sections.flatMap(section => section.ids);
  return ids.length <= 1000 && new Set(ids).size === ids.length &&
    new Set(paper.sections.map(section => section.sectionId)).size === paper.sections.length;
});
export const savePaper = z.strictObject({
  expected: z.uuid().nullable(), baseline: z.string().max(64), paper: paperDraft,
});
export const pickerFilter = z.strictObject({
  query: z.string().trim().max(250), page: z.int().min(0).max(100000),
  chapter: z.string().max(250), sectionId: z.uuid(), language: z.enum(['en', 'hi']).nullable(),
});
export type PaperDraft = z.infer<typeof paperDraft>;
export type PickerFilter = z.infer<typeof pickerFilter>;
export type PaperSection = { id: string; code: string; subjectKey: SubjectKey; questionCount: number };
export type PickedQuestion = PublicQuestion & { chapter: string | null; subject: SubjectKey | null };
export type PaperIssue = 'missing' | 'subject' | 'language' | 'variant' | 'counts' | 'chapter' | 'source' | 'empty' | 'marks';

export function paperStats(paper: PaperDraft, sections: PaperSection[], bank: ReadonlyMap<string, PickedQuestion>) {
  const issues = new Set<PaperIssue>();
  const full = paper.paperKind === 'full' || paper.paperKind === 'pyq_shift';
  const chosen = paper.sections.filter(group => group.ids.length);
  if (!chosen.length) issues.add('empty');
  if (paper.paperKind.startsWith('pyq') && !paper.sourceLabel.trim()) issues.add('source');
  if (full ? chosen.length !== sections.length : chosen.length !== 1) issues.add('counts');
  let total = 0;
  const chapters = new Set<string | null>();
  for (const group of chosen) {
    const section = sections.find(row => row.id === group.sectionId);
    if (!section) { issues.add('missing'); continue; }
    let hindi = 0, english = 0;
    for (const id of group.ids) {
      const q = bank.get(id);
      if (!q) { issues.add('missing'); continue; }
      chapters.add(q.chapter);
      if (q.partDVariant === 'hindi') hindi++;
      if (q.partDVariant === 'english') english++;
      if (q.partDVariant && section.code !== 'D') issues.add('variant');
      if (q.subject && q.subject !== section.subjectKey &&
          !(section.code === 'D' && q.partDVariant === q.subject)) issues.add('subject');
      const en = q.textEn && q.optionsEn?.length === 4;
      const hi = q.textHi && q.optionsHi?.length === 4;
      if ((paper.language !== 'hi' && !en && q.partDVariant !== 'hindi') ||
          (paper.language !== 'en' && !hi && q.partDVariant !== 'english')) issues.add('language');
    }
    if (english !== hindi || ((english || hindi) && (english + hindi !== group.ids.length || paper.language))) {
      issues.add('variant');
    }
    const count = group.ids.length - Math.min(english, hindi);
    if (full && count !== section.questionCount) issues.add('counts');
    total += count;
  }
  if (paper.paperKind === 'pyq_chapter' && (chapters.size !== 1 || chapters.has(null))) issues.add('chapter');
  const marks = Math.round(Number(paper.marksCorrect) * 100) * total / 100;
  if (marks > 9999.99 || !Number.isFinite(marks)) issues.add('marks');
  return { total, marks, issues: [...issues] };
}

export type PaperEventContent = PaperDraft & { withdrawal?: true; reviewStamp?: string };
const reviewBase = z.strictObject({
  id: z.uuid(), expected: z.uuid().nullable(), baseline: z.string().max(64), stamp: z.string().length(64),
});
export const paperReview = z.discriminatedUnion('action', [
  reviewBase.extend({ action: z.enum(['submit', 'approve', 'publish', 'direct', 'withdraw']) }),
  reviewBase.extend({ action: z.literal('return'), reason: z.string().trim().min(1).max(500) }),
]);
export type PaperAction = z.infer<typeof paperReview>['action'];
