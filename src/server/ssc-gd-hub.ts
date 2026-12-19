import 'server-only';

import {
  parseSscGdShifts,
  type SscGdSectionSummary,
  type SscGdShiftItem,
} from '@/lib/ssc-gd-hub';
import { getExam } from '@/server/catalog';

export type SscGdHubBundle = {
  shifts: SscGdShiftItem[];
  sections: SscGdSectionSummary[];
};

/**
 * Loads the published SSC GD catalog once and groups it into bilingual shift
 * pairs and section rows. Falls back to the official 2-mark value only when
 * the catalog has no exam row.
 */
export async function loadSscGdHubData(): Promise<SscGdHubBundle> {
  const catalog = await getExam('ssc-gd');
  const tests = catalog?.tests ?? [];
  const shifts = parseSscGdShifts(tests);
  const rawMarksCorrect = Number(catalog?.exam.defaultMarksCorrect ?? '2');
  const marksPerQuestion =
    Number.isFinite(rawMarksCorrect) && rawMarksCorrect > 0 ? rawMarksCorrect : 2;
  const sections: SscGdSectionSummary[] = (catalog?.sections ?? []).map((section) => ({
    code: section.code,
    nameEn: section.nameEn,
    nameHi: section.nameHi,
    questionCount: section.questionCount,
    maxMarks: section.questionCount * marksPerQuestion,
  }));

  return { shifts, sections };
}
