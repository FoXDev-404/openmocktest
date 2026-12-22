import 'server-only';

import { createHash } from 'node:crypto';
import { unstable_cache } from 'next/cache';
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { hasDatabaseConfig } from '@/db';
import type { DbClient } from '@/db/client';
import { chapters, examSections, exams, mockTestQuestions, mockTests, questions } from '@/db/schema';
import { formatIsoDatesHi, formatTopicTitleEn } from '@/lib/question-prose';
import { withDb } from '@/server/http';
import type {
  ChapterLink,
  ExamPatternSection,
  MockTestKind,
  OptionIndex,
  PaperPayload,
  PartDChoice,
  PublicQuestion,
  QuestionLinks,
  ResultPreviews,
  SubjectKey,
  TestSummary,
} from '@/types/domain';

export type PaperTestRow = {
  slug: string;
  setSlug: string;
  examSlug: string;
  language: 'en' | 'hi' | null;
  examNameEn: string;
  examNameHi: string;
  titleEn: string;
  titleHi: string;
  kind: MockTestKind;
  durationSec: number;
  totalQuestions: number;
  totalMarks: string;
  marksCorrect: string;
  marksWrong: string;
  cutoffJson: Record<string, number> | null;
  youtubeUrl: string | null;
  sourceLabel: string | null;
  startsAt: Date | null;
};

export type PaperSectionRow = {
  code: string;
  subjectKey: SubjectKey;
  nameEn: string;
  nameHi: string;
  topicsEn: string;
  topicsHi: string;
  questionCount: number;
  sortOrder: number;
};

export type PaperQuestionRow = {
  id: string;
  externalId: string;
  sectionCode: string;
  textEn: string | null;
  textHi: string | null;
  optionsEn: string[] | null;
  optionsHi: string[] | null;
  passageEn: string | null;
  passageHi: string | null;
  imageUrl: string | null;
  partDVariant: PartDChoice | null;
  sourceExam?: string | null;
  topic?: PublicQuestion['topic'];
};

export type GradingPaperChapter = {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
};

export type GradingPaperQuestion = PaperQuestionRow & {
  correctIndex: OptionIndex;
  explanationEn: string | null;
  explanationHi: string | null;
  chapterId: string | null;
  chapterSlug: string | null;
  chapterNameEn: string | null;
  chapterNameHi: string | null;
  links: QuestionLinks | null;
};

export type GradingPaper = {
  testId: string;
  testSlug: string;
  durationSec: number;
  marksCorrect: number;
  marksWrong: number;
  totalMarks: number;
  cutoff: Record<string, number> | null;
  chapterLinks: Record<string, ChapterLink> | null;
  chapters: GradingPaperChapter[];
  questions: GradingPaperQuestion[];
};

export function toPublicQuestion(row: PaperQuestionRow): PublicQuestion {
  const source = row.sourceExam?.trim().toLowerCase() ?? '';
  let provenance: PublicQuestion['provenance'];
  if (source.includes('original practice question')) provenance = 'practice';
  else if (source.endsWith('reconstructed from source')) provenance = 'reconstructed';
  else if (source.endsWith('adapted for practice')) provenance = 'adapted';
  return {
    id: row.id,
    externalId: row.externalId,
    sectionCode: row.sectionCode,
    textEn: row.textEn,
    textHi: row.textHi,
    optionsEn: row.optionsEn,
    optionsHi: row.optionsHi,
    passageEn: row.passageEn,
    passageHi: row.passageHi,
    imageUrl: row.imageUrl,
    partDVariant: row.partDVariant,
    ...(provenance ? { provenance } : {}),
    ...(row.topic ? { topic: row.topic } : {}),
  };
}

export function buildPaperPayload(
  testRow: PaperTestRow,
  sectionRows: readonly PaperSectionRow[],
  questionRows: readonly PaperQuestionRow[],
): PaperPayload {
  const test: TestSummary = {
    slug: testRow.slug,
    setSlug: testRow.setSlug,
    examSlug: testRow.examSlug,
    language: testRow.language,
    examNameEn: testRow.examNameEn,
    examNameHi: testRow.examNameHi,
    titleEn: testRow.titleEn,
    titleHi: formatIsoDatesHi(testRow.titleHi),
    kind: testRow.kind,
    durationSec: testRow.durationSec,
    totalQuestions: testRow.totalQuestions,
    totalMarks: Number(testRow.totalMarks),
    marksCorrect: Number(testRow.marksCorrect),
    marksWrong: Number(testRow.marksWrong),
    cutoff: testRow.cutoffJson,
    youtubeUrl: testRow.youtubeUrl,
    sourceLabel: testRow.sourceLabel,
    startsAt: testRow.startsAt ? testRow.startsAt.toISOString() : null,
  };

  const sections: ExamPatternSection[] = sectionRows.map((section) => ({
    code: section.code,
    subjectKey: section.subjectKey,
    nameEn: section.nameEn,
    nameHi: section.nameHi,
    topicsEn: section.topicsEn,
    topicsHi: section.topicsHi,
    questionCount: section.questionCount,
    sortOrder: section.sortOrder,
  }));

  return {
    test,
    sections,
    questions: questionRows.map(toPublicQuestion),
  };
}

export async function loadPublishedPaperFromDb(
  slug: string,
  dbOverride?: DbClient,
): Promise<PaperPayload | null> {
  return withDb(async (db) => {
    const [testRow] = await db
      .select({
        id: mockTests.id,
        examId: exams.id,
        slug: mockTests.slug,
        setSlug: mockTests.setSlug,
        language: mockTests.language,
        examSlug: exams.slug,
        examNameEn: exams.nameEn,
        examNameHi: exams.nameHi,
        titleEn: mockTests.titleEn,
        titleHi: mockTests.titleHi,
        kind: mockTests.kind,
        durationSec: mockTests.durationSec,
        totalQuestions: mockTests.totalQuestions,
        totalMarks: mockTests.totalMarks,
        marksCorrect: mockTests.marksCorrect,
        marksWrong: mockTests.marksWrong,
        cutoffJson: mockTests.cutoffJson,
        youtubeUrl: mockTests.youtubeUrl,
        sourceLabel: mockTests.sourceLabel,
        startsAt: mockTests.startsAt,
      })
      .from(mockTests)
      .innerJoin(exams, eq(mockTests.examId, exams.id))
      .where(and(eq(mockTests.slug, slug), eq(mockTests.isPublished, true), eq(exams.isActive, true)));

    if (!testRow) return null;

    const sectionsQuery = db
      .select({
        code: examSections.code,
        subjectKey: examSections.subjectKey,
        nameEn: examSections.nameEn,
        nameHi: examSections.nameHi,
        topicsEn: examSections.topicsEn,
        topicsHi: examSections.topicsHi,
        questionCount: examSections.questionCount,
        sortOrder: examSections.sortOrder,
      })
      .from(examSections)
      .where(eq(examSections.examId, testRow.examId))
      .orderBy(asc(examSections.sortOrder));

    const questionsQuery = db
      .select({
        id: questions.id,
        externalId: questions.externalId,
        sectionCode: examSections.code,
        textEn: questions.textEn,
        textHi: questions.textHi,
        optionsEn: questions.optionsEn,
        optionsHi: questions.optionsHi,
        passageEn: questions.passageEn,
        passageHi: questions.passageHi,
        imageUrl: questions.imageUrl,
        partDVariant: questions.partDVariant,
        sourceExam: questions.sourceExam,
        chapterNameEn: chapters.nameEn,
        chapterNameHi: chapters.nameHi,
      })
      .from(mockTestQuestions)
      .innerJoin(questions, eq(mockTestQuestions.questionId, questions.id))
      .innerJoin(examSections, eq(mockTestQuestions.sectionId, examSections.id))
      .leftJoin(chapters, eq(questions.chapterId, chapters.id))
      .where(and(eq(mockTestQuestions.testId, testRow.id), eq(questions.status, 'published')))
      .orderBy(asc(mockTestQuestions.position));

    // Run queries sequentially over max:1 Supavisor connections to avoid postgres.js pipelining stalls.
    const sectionRows = await sectionsQuery;
    const questionRows = await questionsQuery;
    const previews = await loadResultPreviews(db, testRow.examId, slug);
    return { ...projectPaper(testRow, sectionRows, questionRows), previews };
  }, dbOverride);
}

export function projectPaper(
  testRow: PaperTestRow,
  sectionRows: PaperSectionRow[],
  questionRows: (PaperQuestionRow & { chapterNameEn: string | null; chapterNameHi: string | null })[],
) {
  const sectionTopicMap = new Map<string, { en: string[]; hi: string[] }>();
  for (const row of questionRows) {
    let entry = sectionTopicMap.get(row.sectionCode);
    if (!entry) {
      entry = { en: [], hi: [] };
      sectionTopicMap.set(row.sectionCode, entry);
    }
    if (row.chapterNameEn) {
      const formattedEn = formatTopicTitleEn(row.chapterNameEn);
      if (!entry.en.includes(formattedEn)) entry.en.push(formattedEn);
    }
    if (row.chapterNameHi && row.chapterNameHi !== row.chapterNameEn) {
      if (!entry.hi.includes(row.chapterNameHi)) entry.hi.push(row.chapterNameHi);
    }
  }
  const paperSections =
    testRow.kind === 'pyq_chapter'
      ? sectionRows.flatMap((section) => {
          const count = questionRows.filter((question) => question.sectionCode === section.code).length;
          return count
            ? [
                {
                  ...section,
                  questionCount: count,
                  topicsEn: formatTopicTitleEn(testRow.titleEn),
                  topicsHi: formatIsoDatesHi(testRow.titleHi),
                },
              ]
            : [];
        })
      : sectionRows.map((section) => {
          const derived = sectionTopicMap.get(section.code);
          return {
            ...section,
            topicsEn: derived && derived.en.length > 0 ? derived.en.join(', ') : section.topicsEn,
            topicsHi:
              derived && derived.hi.length > 0
                ? derived.hi.join(', ')
                : section.topicsHi === section.topicsEn && derived && derived.en.length > 0
                  ? derived.en.join(', ')
                  : section.topicsHi,
          };
        });
  const paperQuestions = testRow.kind === 'full' ? questionRows : questionRows.map((row) => {
    const { chapterNameEn, chapterNameHi, ...question } = row;
    const formattedEn = chapterNameEn ? formatTopicTitleEn(chapterNameEn) : null;
    const nameHi = chapterNameHi === chapterNameEn ? null : chapterNameHi;
    return formattedEn || nameHi
      ? { ...question, topic: { nameEn: formattedEn, nameHi } }
      : question;
  });
  // The builder can reorder sections or publish a single-subject drill.
  const order = new Map([...sectionTopicMap.keys()].map((code, index) => [code, index]));
  const included = paperSections.filter(section => order.has(section.code))
    .sort((a, b) => (order.get(a.code) ?? 0) - (order.get(b.code) ?? 0))
    .map((section, index) => ({
      ...section, sortOrder: index + 1,
      questionCount: questionRows.filter(q => q.sectionCode === section.code && q.partDVariant !== 'english').length,
    }));
  return buildPaperPayload(testRow, included, paperQuestions);
}

/** Small, public catalog suggestions cached with the paper and invalidated on import. */
export async function loadResultPreviews(db: DbClient, examId: string, currentSlug: string): Promise<ResultPreviews> {
  const fields = {
    slug: mockTests.slug, setSlug: mockTests.setSlug, kind: mockTests.kind, titleEn: mockTests.titleEn,
    titleHi: mockTests.titleHi, totalQuestions: mockTests.totalQuestions,
    totalMarks: mockTests.totalMarks, durationSec: mockTests.durationSec,
  };
  const publishedPeers = and(eq(mockTests.examId, examId), eq(mockTests.isPublished, true), ne(mockTests.slug, currentSlug));
  const papersQuery = db.selectDistinctOn([mockTests.kind], fields).from(mockTests)
    .where(and(publishedPeers, inArray(mockTests.kind, ['full','pyq_shift'])))
    .orderBy(mockTests.kind, sql`case when ${mockTests.slug} > ${currentSlug} then 0 else 1 end`, mockTests.slug);
  const subjectsQuery = db.selectDistinctOn([examSections.code], { ...fields, section: examSections.code })
    .from(mockTests).innerJoin(mockTestQuestions, eq(mockTestQuestions.testId, mockTests.id))
    .innerJoin(examSections, eq(examSections.id, mockTestQuestions.sectionId))
    .where(and(publishedPeers, eq(mockTests.kind,'subject')))
    .orderBy(examSections.code, mockTests.slug);
  const papers = await papersQuery;
  const subjects = await subjectsQuery;
  const previews: ResultPreviews = { subjects: {} };
  for (const paper of papers) {
    previews[paper.kind === 'full' ? 'full' : 'shift'] = { ...paper, totalMarks: Number(paper.totalMarks) };
  }
  for (const paper of subjects) previews.subjects[paper.section] = { ...paper, totalMarks: Number(paper.totalMarks) };
  return previews;
}

export function getCachedPaperBySlug(slug: string): Promise<PaperPayload | null> {
  return unstable_cache(
    () => loadPublishedPaperFromDb(slug),
    ['mock-paper', slug, process.env.CATALOG_BUILD_ID ?? ''],
    { revalidate: 3600, tags: ['catalog', `mock:${slug}`] },
  )();
}

export type PublishedTestRouteInfo = {
  slug: string;
  examSlug: string;
  setSlug: string;
  kind: MockTestKind;
  language: 'en' | 'hi' | null;
  examNameEn: string;
  examNameHi: string;
  titleEn: string;
  titleHi: string;
  totalQuestions: number;
  totalMarks: string;
  durationSec: number;
  marksCorrect: string;
  marksWrong: string;
};

async function fetchPublishedTestRouteInfo(
  slug: string,
  dbOverride?: DbClient,
): Promise<PublishedTestRouteInfo | null> {
  return withDb(async (db) => {
    const [row] = await db
      .select({
        slug: mockTests.slug,
        examSlug: exams.slug,
        setSlug: mockTests.setSlug,
        kind: mockTests.kind,
        language: mockTests.language,
        examNameEn: exams.nameEn,
        examNameHi: exams.nameHi,
        titleEn: mockTests.titleEn,
        titleHi: mockTests.titleHi,
        totalQuestions: mockTests.totalQuestions,
        totalMarks: mockTests.totalMarks,
        durationSec: mockTests.durationSec,
        marksCorrect: mockTests.marksCorrect,
        marksWrong: mockTests.marksWrong,
      })
      .from(mockTests)
      .innerJoin(exams, eq(mockTests.examId, exams.id))
      .where(and(eq(mockTests.slug, slug), eq(mockTests.isPublished, true), eq(exams.isActive, true)));
    if (!row) return null;
    return {
      ...row,
      titleHi: formatIsoDatesHi(row.titleHi),
    };
  }, dbOverride);
}

const readPublishedTestRouteInfo = unstable_cache(
  async (slug: string) => fetchPublishedTestRouteInfo(slug),
  ['published-test-route-info-v2', process.env.CATALOG_BUILD_ID ?? ''],
  { tags: ['catalog'], revalidate: 3600 },
);

export async function loadPublishedTestRouteInfo(
  slug: string,
  dbOverride?: DbClient,
): Promise<PublishedTestRouteInfo | null> {
  if (dbOverride) return fetchPublishedTestRouteInfo(slug, dbOverride);
  if (!hasDatabaseConfig()) return null;
  try {
    return await readPublishedTestRouteInfo(slug);
  } catch {
    return null;
  }
}

export function computeEtag(value: unknown): string {
  const hash = createHash('sha256').update(JSON.stringify(value)).digest('base64url');
  return `"${hash}"`;
}
