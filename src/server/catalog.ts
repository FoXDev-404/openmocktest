import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { and, asc, desc, eq } from 'drizzle-orm';
import { exams, examSections, mockTests } from '@/db/schema';
import { EXAM_HUBS } from '@/config/exams';
import { withDb } from './http';

const readExam = unstable_cache(
  async (slug: string) =>
    withDb(async (db) => {
      const [exam] = await db
        .select()
        .from(exams)
        .where(and(eq(exams.slug, slug), eq(exams.isActive, true)));
      if (!exam) return null;
      const sections = await db
        .select()
        .from(examSections)
        .where(eq(examSections.examId, exam.id))
        .orderBy(asc(examSections.sortOrder));
      const tests = await db
        .select({
          slug: mockTests.slug,
          setSlug: mockTests.setSlug,
          kind: mockTests.kind,
          titleEn: mockTests.titleEn,
          titleHi: mockTests.titleHi,
          durationSec: mockTests.durationSec,
          totalQuestions: mockTests.totalQuestions,
          totalMarks: mockTests.totalMarks,
          isFree: mockTests.isFree,
        })
        .from(mockTests)
        .where(and(eq(mockTests.examId, exam.id), eq(mockTests.isPublished, true)))
        .orderBy(desc(mockTests.publishedAt), asc(mockTests.slug));
      return { exam, sections, tests: tests.map((test) => ({ ...test, examSlug: slug })) };
    }),
  ['exam-catalog'],
  { tags: ['catalog'], revalidate: 3600 },
);

export const getExam = cache(async (slug: string) => {
  if (!EXAM_HUBS.some((hub) => hub.id === slug) || !process.env.DATABASE_URL) return null;
  return readExam(slug);
});
export type Catalog = NonNullable<Awaited<ReturnType<typeof getExam>>>;
export type CatalogTest = Catalog['tests'][number];
