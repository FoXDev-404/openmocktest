import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { and, asc, desc, eq, inArray, ne, notLike, or } from 'drizzle-orm';
import { exams, examSections, mockTests } from '@/db/schema';
import { hasDatabaseConfig } from '@/db';
import { EXAM_HUBS } from '@/config/exams';
import { formatIsoDatesHi, formatTopicTitleEn } from '@/lib/question-prose';
import { readPublicKvJson, writePublicKvJson } from '@/server/public-paper-cache';
import { withDb } from './http';

const CHAPTER_SLUG_ALIASES: Record<string, string> = {
  percentage: 'percentages',
};

export function resolveChapterSlugAlias(chapterSlug: string): string {
  return CHAPTER_SLUG_ALIASES[chapterSlug] ?? chapterSlug;
}

function catalogKvKey(slug: string) {
  return `catalog:v3:${slug}`;
}

function chaptersKvKey(slug: string) {
  return `chapters:v2:${slug}`;
}

function parseShiftSortKey(slug: string): { date: string; shift: number; langOrder: number } {
  const match = /(\d{4}-\d{2}-\d{2})-shift-(\d+)-(en|hi)$/.exec(slug);
  if (!match) return { date: '', shift: 99, langOrder: 9 };
  return {
    date: match[1] ?? '',
    shift: Number(match[2] ?? '99'),
    langOrder: match[3] === 'en' ? 0 : 1,
  };
}

export type ChapterDirectoryEntry = {
  chapterSlug: string;
  titleEn: string;
  titleHi: string;
  totalQuestions: number;
  languages: ('en' | 'hi')[];
};

function normalizeChapterSlug(setSlug: string): string {
  return setSlug.replace(/^chapter-/, '').replace(/-(en|hi)$/, '');
}

async function fetchExamFromDb(slug: string, chapterSlug?: string) {
  return withDb(async (db) => {
    const [exam] = await db
      .select()
      .from(exams)
      .where(and(eq(exams.slug, slug), eq(exams.isActive, true)));
    if (!exam) return null;
    const resolvedChapter = chapterSlug ? resolveChapterSlugAlias(chapterSlug) : undefined;
    const chapterFilter = resolvedChapter
      ? and(
          eq(mockTests.kind, 'pyq_chapter'),
          inArray(mockTests.setSlug, [
            resolvedChapter,
            `chapter-${resolvedChapter}-en`,
            `chapter-${resolvedChapter}-hi`,
          ]),
        )
      : slug === 'rrb-ntpc'
        ? or(ne(mockTests.kind, 'pyq_chapter'), notLike(mockTests.setSlug, 'chapter-%'))
        : undefined;
    const sectionsQuery = db
      .select()
      .from(examSections)
      .where(eq(examSections.examId, exam.id))
      .orderBy(asc(examSections.sortOrder));
    const testsQuery = db
      .select({
        slug: mockTests.slug,
        setSlug: mockTests.setSlug,
        kind: mockTests.kind,
        titleEn: mockTests.titleEn,
        titleHi: mockTests.titleHi,
        durationSec: mockTests.durationSec,
        totalQuestions: mockTests.totalQuestions,
        totalMarks: mockTests.totalMarks,
        marksCorrect: mockTests.marksCorrect,
        marksWrong: mockTests.marksWrong,
        isFree: mockTests.isFree,
      })
      .from(mockTests)
      .where(and(eq(mockTests.examId, exam.id), eq(mockTests.isPublished, true), chapterFilter))
      .orderBy(desc(mockTests.publishedAt), asc(mockTests.slug));
    // Run queries sequentially over max:1 Supavisor connections to avoid postgres.js pipelining stalls.
    const sections = await sectionsQuery;
    const tests = await testsQuery;
    const sortedTests = tests
      .map((test) => ({
        ...test,
        titleEn: test.kind === 'pyq_chapter' ? formatTopicTitleEn(test.titleEn) : test.titleEn,
        titleHi: formatIsoDatesHi(test.titleHi),
        examSlug: slug,
      }))
      .sort((a, b) => {
        const ka = parseShiftSortKey(a.slug);
        const kb = parseShiftSortKey(b.slug);
        if (ka.date && kb.date) {
          if (ka.date !== kb.date) return kb.date.localeCompare(ka.date);
          if (ka.shift !== kb.shift) return ka.shift - kb.shift;
          if (ka.langOrder !== kb.langOrder) return ka.langOrder - kb.langOrder;
        } else if (ka.date !== kb.date) {
          return ka.date ? -1 : 1;
        }
        return a.slug.localeCompare(b.slug);
      });
    return {
      exam,
      sections,
      tests: sortedTests,
    };
  });
}

const readExam = unstable_cache(
  async (slug: string, chapterSlug?: string) => {
    if (!chapterSlug) {
      const cached = await readPublicKvJson<Awaited<ReturnType<typeof fetchExamFromDb>>>(catalogKvKey(slug));
      if (cached) return cached;
    }
    const result = await fetchExamFromDb(slug, chapterSlug);
    if (!chapterSlug && result) {
      await writePublicKvJson(catalogKvKey(slug), result, 3600);
    }
    return result;
  },
  ['exam-catalog', process.env.CATALOG_BUILD_ID ?? ''],
  { tags: ['catalog'], revalidate: 3600 },
);

function resolveDbExamSlug(slug: string): string {
  if (slug === 'rrb-ntpc-graduate' || slug === 'rrb-ntpc-undergraduate') return 'rrb-ntpc';
  return slug;
}

function isSupportedCatalogSlug(slug: string): boolean {
  return slug === 'rrb-ntpc' || EXAM_HUBS.some((hub) => hub.id === slug);
}

export const getExam = cache(async (slug: string, chapterSlug?: string) => {
  if (!isSupportedCatalogSlug(slug) || !hasDatabaseConfig()) return null;
  return readExam(resolveDbExamSlug(slug), chapterSlug);
});
export type Catalog = NonNullable<Awaited<ReturnType<typeof getExam>>>;
export type CatalogTest = Catalog['tests'][number];

async function fetchChapterDirectoriesFromDb(slug: string): Promise<ChapterDirectoryEntry[]> {
  return withDb(async (db) => {
    const [exam] = await db
      .select({ id: exams.id })
      .from(exams)
      .where(and(eq(exams.slug, slug), eq(exams.isActive, true)));
    if (!exam) return [];
    const rows = await db
      .select({
        setSlug: mockTests.setSlug,
        language: mockTests.language,
        titleEn: mockTests.titleEn,
        titleHi: mockTests.titleHi,
        totalQuestions: mockTests.totalQuestions,
      })
      .from(mockTests)
      .where(
        and(
          eq(mockTests.examId, exam.id),
          eq(mockTests.isPublished, true),
          eq(mockTests.kind, 'pyq_chapter'),
        ),
      )
      .orderBy(asc(mockTests.setSlug));

    const map = new Map<string, ChapterDirectoryEntry>();
    for (const row of rows) {
      const baseSlug = normalizeChapterSlug(row.setSlug);
      const lang = row.language === 'hi' ? 'hi' : 'en';
      const existing = map.get(baseSlug);
      if (existing) {
        if (!existing.languages.includes(lang)) existing.languages.push(lang);
        if (row.totalQuestions > existing.totalQuestions) existing.totalQuestions = row.totalQuestions;
        if (lang === 'en') {
          existing.titleEn = formatTopicTitleEn(row.titleEn);
          existing.titleHi = formatIsoDatesHi(row.titleHi);
        }
      } else {
        map.set(baseSlug, {
          chapterSlug: baseSlug,
          titleEn: formatTopicTitleEn(row.titleEn),
          titleHi: formatIsoDatesHi(row.titleHi),
          totalQuestions: row.totalQuestions,
          languages: [lang],
        });
      }
    }
    return [...map.values()].sort(
      (a, b) => b.totalQuestions - a.totalQuestions || a.titleEn.localeCompare(b.titleEn),
    );
  });
}

const readChapterDirectories = unstable_cache(
  async (slug: string) => {
    const cached = await readPublicKvJson<ChapterDirectoryEntry[]>(chaptersKvKey(slug));
    if (cached) return cached;
    const rows = await fetchChapterDirectoriesFromDb(slug);
    await writePublicKvJson(chaptersKvKey(slug), rows, 3600);
    return rows;
  },
  ['exam-chapters', process.env.CATALOG_BUILD_ID ?? ''],
  { tags: ['catalog'], revalidate: 3600 },
);

export const getChapterDirectories = cache(async (slug: string): Promise<ChapterDirectoryEntry[]> => {
  if (!isSupportedCatalogSlug(slug) || !hasDatabaseConfig()) return [];
  try {
    return await readChapterDirectories(resolveDbExamSlug(slug));
  } catch {
    return [];
  }
});

export type ExamCountSummary = {
  mocks: number;
  pyqs: number;
  drills: number;
  shifts: number;
  uniqueDrills: number;
};

async function fetchExamPublishedCountsFromDb(): Promise<Record<string, ExamCountSummary>> {
  return withDb(async (db) => {
    const rows = await db
      .select({
        examSlug: exams.slug,
        kind: mockTests.kind,
        testSlug: mockTests.slug,
      })
      .from(mockTests)
      .innerJoin(exams, eq(mockTests.examId, exams.id))
      .where(and(eq(mockTests.isPublished, true), eq(exams.isActive, true)));

    const summary: Record<string, ExamCountSummary> = {};
    const uniqueShifts = new Map<string, Set<string>>();
    const uniqueChapters = new Map<string, Set<string>>();

    for (const row of rows) {
      const publicSlug =
        row.examSlug === 'rrb-ntpc'
          ? row.testSlug.includes('-undergraduate-')
            ? 'rrb-ntpc-undergraduate'
            : 'rrb-ntpc-graduate'
          : row.examSlug;
      const entry = (summary[publicSlug] ??= {
        mocks: 0,
        pyqs: 0,
        drills: 0,
        shifts: 0,
        uniqueDrills: 0,
      });
      const baseSlug = row.testSlug.replace(/-(en|hi)$/, '');
      if (row.kind === 'pyq_chapter') {
        entry.drills += 1;
        let set = uniqueChapters.get(publicSlug);
        if (!set) {
          set = new Set<string>();
          uniqueChapters.set(publicSlug, set);
        }
        set.add(baseSlug);
        entry.uniqueDrills = set.size;
      } else if (row.kind === 'pyq_shift' || row.kind === 'pyq_subject') {
        entry.pyqs += 1;
        let set = uniqueShifts.get(publicSlug);
        if (!set) {
          set = new Set<string>();
          uniqueShifts.set(publicSlug, set);
        }
        set.add(baseSlug);
        entry.shifts = set.size;
      } else {
        entry.mocks += 1;
      }
    }
    return summary;
  });
}

const readExamPublishedCounts = unstable_cache(
  async () => {
    const cached = await readPublicKvJson<Record<string, ExamCountSummary>>('exam-counts:v3');
    if (cached) return cached;
    const result = await fetchExamPublishedCountsFromDb();
    await writePublicKvJson('exam-counts:v3', result, 3600);
    return result;
  },
  ['exam-published-counts-v3', process.env.CATALOG_BUILD_ID ?? ''],
  { tags: ['catalog'], revalidate: 3600 },
);

export const getExamPublishedCounts = cache(async (): Promise<Record<string, ExamCountSummary>> => {
  if (!hasDatabaseConfig()) return {};
  try {
    return await readExamPublishedCounts();
  } catch {
    return {};
  }
});
