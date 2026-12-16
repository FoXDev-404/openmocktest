import 'server-only';
import { cache } from 'react';
import { examSections, exams } from '@/db/schema';
import { withDb } from './http';

export type SectionLabel = { nameEn: string; nameHi: string };

export type DashboardCatalog = {
  examSlugById: ReadonlyMap<string, string>;
  sectionsByExam: ReadonlyMap<string, ReadonlyMap<string, SectionLabel>>;
};

const EMPTY: DashboardCatalog = { examSlugById: new Map(), sectionsByExam: new Map() };

// Catalog reads stay on Drizzle. A missing or unreachable DB degrades to section codes
// instead of failing the signed-in dashboard.
export const loadDashboardCatalog = cache(async (): Promise<DashboardCatalog> => {
  try {
    return await withDb(async (db) => {
      // Sequential queries: max:1 Supavisor connections must not pipeline.
      const examRows = await db.select({ id: exams.id, slug: exams.slug }).from(exams);
      const sectionRows = await db
        .select({
          examId: examSections.examId,
          code: examSections.code,
          nameEn: examSections.nameEn,
          nameHi: examSections.nameHi,
        })
        .from(examSections);
      const examSlugById = new Map(examRows.map((row) => [row.id, row.slug]));
      const sectionsByExam = new Map<string, Map<string, SectionLabel>>();
      for (const row of sectionRows) {
        let byCode = sectionsByExam.get(row.examId);
        if (!byCode) {
          byCode = new Map();
          sectionsByExam.set(row.examId, byCode);
        }
        byCode.set(row.code, { nameEn: row.nameEn, nameHi: row.nameHi });
      }
      return { examSlugById, sectionsByExam };
    });
  } catch {
    return EMPTY;
  }
});
