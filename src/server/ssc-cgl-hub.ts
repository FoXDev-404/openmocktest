import 'server-only';

import {
  parseSscCglShifts,
  type SscCglSectionSummary,
  type SscCglShiftItem,
} from '@/lib/ssc-cgl-hub';
import { getExam } from '@/server/catalog';

export type SscCglHubBundle = {
  shifts: SscCglShiftItem[];
  sections: SscCglSectionSummary[];
};

/**
 * Loads the published SSC CGL catalog once and turns it into the bilingual
 * shift pairs and section rows the hub renders. Falls back to the official
 * 2-mark Tier 1 value only when the catalog has no exam row.
 */
export async function loadSscCglHubData(): Promise<SscCglHubBundle> {
  const catalog = await getExam('ssc-cgl');
  const tests = catalog?.tests ?? [];
  const shifts = parseSscCglShifts(tests);
  const rawMarksCorrect = Number(catalog?.exam.defaultMarksCorrect ?? '2');
  const marksPerQuestion =
    Number.isFinite(rawMarksCorrect) && rawMarksCorrect > 0 ? rawMarksCorrect : 2;
  const sections: SscCglSectionSummary[] = (catalog?.sections ?? []).map((section) => ({
    code: section.code,
    nameEn: section.nameEn,
    nameHi: section.nameHi,
    questionCount: section.questionCount,
    maxMarks: section.questionCount * marksPerQuestion,
  }));

  return { shifts, sections };
}
