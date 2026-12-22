import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { loadEnvConfig } from '@next/env';
import { protectBankQuestions, protectManagedPapers } from '../../src/db/question-import';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { createDb, type DbClient } from '@/db/client';
import { chapters, examSections, exams, mockTestQuestions, mockTests, questions } from '@/db/schema';
import {
  SSC_GD_CHAPTERS,
  SSC_GD_CHAPTER_BY_SLUG,
  type SscGdChapter,
} from '@/lib/ssc-gd-chapters';
import {
  SSC_GD_DB_EXAM_SLUG,
  SSC_GD_SECTION_INFO,
  adaptSscGdPaper,
  validateSscGdCollection,
  type AdaptedSscGdPaper,
  type SscGdSectionCode,
} from '@/lib/ssc-gd-adapter';

const DEFAULT_DATASET = 'data/SSC-GD-2026-OpenMockTest-Enriched-v4';
const SOURCE_PAPER_PATH = /^papers[\\/](English|Hindi)[\\/][^\\/]+\.json$/i;

const EXAM_ROW = {
  slug: SSC_GD_DB_EXAM_SLUG,
  nameEn: 'SSC GD Constable',
  nameHi: 'एसएससी जीडी कांस्टेबल',
  groupName: 'SSC',
  defaultDurationSec: 3600,
  defaultMarksCorrect: '2.00',
  defaultMarksWrong: '0.25',
} as const;

type CliOptions = {
  apply: boolean;
  skipRevalidate: boolean;
  inputPath: string;
};

type DbTransaction = Parameters<Parameters<DbClient['transaction']>[0]>[0];

function parseArgs(args: string[]): CliOptions {
  let apply = false;
  let dryRun = false;
  let skipRevalidate = false;
  let inputPath: string | undefined;
  for (const arg of args) {
    if (arg === '--apply') apply = true;
    else if (arg === '--dry-run') dryRun = true;
    else if (arg === '--skip-revalidate') skipRevalidate = true;
    else if (arg.startsWith('-')) throw new Error(`Unknown argument: ${arg}`);
    else if (inputPath) throw new Error(`Unexpected extra input path: ${arg}`);
    else inputPath = arg;
  }
  if (apply && dryRun) throw new Error('--apply and --dry-run cannot be used together.');
  return { apply, skipRevalidate, inputPath: inputPath ?? DEFAULT_DATASET };
}

async function findDatasetRoot(startPath: string): Promise<string> {
  let current = (await stat(startPath)).isDirectory() ? startPath : dirname(startPath);
  while (true) {
    if (
      existsSync(resolve(current, 'papers', 'English'))
      && existsSync(resolve(current, 'papers', 'Hindi'))
    ) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  throw new Error(`No dataset root with papers/English and papers/Hindi found above ${startPath}.`);
}

async function resolvePaperFiles(inputPath: string, root: string): Promise<string[]> {
  const input = resolve(inputPath);
  const details = await stat(input);
  if (!details.isDirectory()) return [input];
  const files: string[] = [];
  const visit = async (directory: string) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.json')) files.push(path);
    }
  };
  await visit(input);
  const paperFiles = files
    .filter((file) => SOURCE_PAPER_PATH.test(relative(root, file)))
    .sort((a, b) => a.localeCompare(b));
  if (paperFiles.length === 0) {
    throw new Error(`No source papers found under ${inputPath}; expected JSON files under papers/English or papers/Hindi.`);
  }
  return paperFiles;
}

function checkImagePath(root: string, imageKey: string): void {
  const fullPath = resolve(root, imageKey);
  const fromRoot = relative(root, fullPath);
  if (fromRoot.startsWith(`..${sep}`) || fromRoot === '..' || !existsSync(fullPath)) {
    throw new Error(`Image referenced by the dataset is missing or outside its root: ${imageKey}`);
  }
}

function checkPublicImagePath(imageKey: string): void {
  const publicPath = resolve(process.cwd(), 'public', imageKey);
  if (!existsSync(publicPath)) {
    throw new Error(`Public image is missing: public/${imageKey}. Copy the dataset images into public/ before importing.`);
  }
}

async function loadPapers(
  root: string,
  files: readonly string[],
  imageBaseUrl: string | undefined,
): Promise<AdaptedSscGdPaper[]> {
  const papers: AdaptedSscGdPaper[] = [];
  for (const file of files) {
    let input: unknown;
    try {
      input = JSON.parse(await readFile(file, 'utf8')) as unknown;
    } catch (error) {
      throw new Error(`Unable to parse ${relative(root, file)}: ${error instanceof Error ? error.message : String(error)}`);
    }
    const adapted = adaptSscGdPaper(input, imageBaseUrl);
    for (const imageKey of adapted.imageKeys) {
      checkImagePath(root, imageKey);
      checkPublicImagePath(imageKey);
    }
    papers.push(adapted);
  }
  return papers;
}

function sectionTopics(papers: readonly AdaptedSscGdPaper[]): Record<SscGdSectionCode, SscGdChapter[]> {
  const used = new Map<SscGdSectionCode, Set<string>>();
  for (const code of Object.keys(SSC_GD_SECTION_INFO) as SscGdSectionCode[]) {
    used.set(code, new Set());
  }
  for (const paper of papers) {
    for (const question of paper.questions) {
      used.get(question.sectionCode)?.add(question.chapterSlug);
    }
  }
  const order = new Map(SSC_GD_CHAPTERS.map((chapter, index) => [chapter.slug, index] as const));
  const result = {} as Record<SscGdSectionCode, SscGdChapter[]>;
  for (const [code, slugs] of used) {
    result[code] = [...slugs]
      .map((slug) => SSC_GD_CHAPTER_BY_SLUG.get(slug))
      .filter((chapter): chapter is SscGdChapter => Boolean(chapter))
      .sort((a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0));
  }
  return result;
}

async function ensureExam(tx: DbTransaction): Promise<{ id: string; created: boolean }> {
  const [existing] = await tx.select({ id: exams.id })
    .from(exams)
    .where(eq(exams.slug, EXAM_ROW.slug))
    .for('update');
  if (existing) return { id: existing.id, created: false };

  const [maxRow] = await tx.select({
    max: sql<number>`coalesce(max(${exams.sortOrder}), 0)::int`,
  }).from(exams);
  const [created] = await tx.insert(exams).values({
    ...EXAM_ROW,
    isActive: true,
    sortOrder: (maxRow?.max ?? 0) + 1,
  }).returning({ id: exams.id });
  if (!created) throw new Error('Could not create the SSC GD exam row.');
  return { id: created.id, created: true };
}

async function ensureSections(
  tx: DbTransaction,
  examId: string,
  papers: readonly AdaptedSscGdPaper[],
): Promise<Map<SscGdSectionCode, string>> {
  const topics = sectionTopics(papers);
  const ids = new Map<SscGdSectionCode, string>();
  const codes = Object.keys(SSC_GD_SECTION_INFO) as SscGdSectionCode[];
  for (const [sortOrder, code] of codes.entries()) {
    const info = SSC_GD_SECTION_INFO[code];
    const topicRows = topics[code];
    const values = {
      subjectKey: info.subjectKey,
      nameEn: info.nameEn,
      nameHi: info.nameHi,
      topicsEn: topicRows.map((chapter) => chapter.nameEn).join(', '),
      topicsHi: topicRows.map((chapter) => chapter.nameHi).join(', '),
      questionCount: 20,
      sortOrder,
    };
    const found = await tx.select({
      id: examSections.id,
      subjectKey: examSections.subjectKey,
    }).from(examSections).where(and(
      eq(examSections.examId, examId),
      eq(examSections.code, code),
    ));
    if (found.length > 1) {
      throw new Error(`Multiple existing exam sections use code ${code} for SSC GD.`);
    }
    const [existing] = found;
    if (existing && existing.subjectKey !== info.subjectKey) {
      throw new Error(`Existing SSC GD section ${code} has subject ${existing.subjectKey}, expected ${info.subjectKey}.`);
    }
    if (existing) {
      await tx.update(examSections).set(values).where(eq(examSections.id, existing.id));
      ids.set(code, existing.id);
    } else {
      const [created] = await tx.insert(examSections).values({
        examId,
        code,
        ...values,
      }).returning({ id: examSections.id });
      if (!created) throw new Error(`Could not create exam section ${code}.`);
      ids.set(code, created.id);
    }
  }
  return ids;
}

async function ensureChapters(tx: DbTransaction): Promise<{
  ids: Map<string, string>;
  inserted: number;
}> {
  const slugs = SSC_GD_CHAPTERS.map((chapter) => chapter.slug);
  const existingRows = await tx.select({
    id: chapters.id,
    slug: chapters.slug,
    subjectKey: chapters.subjectKey,
  }).from(chapters).where(inArray(chapters.slug, slugs));
  const existingBySlug = new Map(existingRows.map((row) => [row.slug, row]));
  for (const chapter of SSC_GD_CHAPTERS) {
    const existing = existingBySlug.get(chapter.slug);
    if (existing && existing.subjectKey !== chapter.subjectKey) {
      throw new Error(`Existing chapter ${chapter.slug} has subject ${existing.subjectKey}, expected ${chapter.subjectKey}.`);
    }
  }

  const missing = SSC_GD_CHAPTERS.filter((chapter) => !existingBySlug.has(chapter.slug));
  if (missing.length) {
    const [maxRow] = await tx.select({
      max: sql<number>`coalesce(max(${chapters.sortOrder}), -1)::int`,
    }).from(chapters);
    const startSortOrder = (maxRow?.max ?? -1) + 1;
    await tx.insert(chapters).values(missing.map((chapter, index) => ({
      slug: chapter.slug,
      subjectKey: chapter.subjectKey,
      nameEn: chapter.nameEn,
      nameHi: chapter.nameHi,
      sortOrder: startSortOrder + index,
    }))).onConflictDoNothing({ target: chapters.slug });
  }

  const chapterRows = await tx.select({
    id: chapters.id,
    slug: chapters.slug,
  }).from(chapters).where(inArray(chapters.slug, slugs));
  const ids = new Map(chapterRows.map((chapter) => [chapter.slug, chapter.id]));
  for (const slug of slugs) {
    if (!ids.has(slug)) throw new Error(`Chapter ${slug} was not resolved.`);
  }
  return { ids, inserted: missing.length };
}

async function importPapers(
  db: DbClient,
  papers: readonly AdaptedSscGdPaper[],
): Promise<{
  examId: string;
  examCreated: boolean;
  chaptersInserted: number;
  testsUpserted: number;
  questionsUpserted: number;
}> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    await protectManagedPapers(tx, papers.map(paper => paper.testSlug));
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:import-ssc-gd'))`);
    const exam = await ensureExam(tx);
    const sectionIds = await ensureSections(tx, exam.id, papers);
    const chapterData = await ensureChapters(tx);

    let testsUpserted = 0;
    let questionsUpserted = 0;

    for (const paper of papers) {
      const timestamp = new Date();
      const testValues = {
        examId: exam.id,
        slug: paper.testSlug,
        setSlug: paper.setSlug,
        language: paper.language,
        titleEn: paper.titleEn,
        titleHi: paper.titleHi,
        kind: 'pyq_shift' as const,
        durationSec: paper.durationSec,
        totalQuestions: paper.totalQuestions,
        totalMarks: paper.totalMarks.toFixed(2),
        marksCorrect: paper.marksCorrect.toFixed(2),
        marksWrong: paper.marksWrong.toFixed(10),
        cutoffJson: null,
        youtubeUrl: null,
        chapterLinksJson: null,
        sourceLabel: paper.sourceLabel,
      };
      const [test] = await tx.insert(mockTests).values({
        ...testValues,
        isFree: true,
        isPublished: true,
        publishedAt: timestamp,
      }).onConflictDoUpdate({
        target: mockTests.slug,
        setWhere: eq(mockTests.examId, exam.id),
        set: {
          ...testValues,
          isPublished: true,
          publishedAt: sql`coalesce(${mockTests.publishedAt}, excluded.published_at)`,
        },
      }).returning({ id: mockTests.id });
      if (!test) throw new Error(`Could not save paper ${paper.testSlug}.`);
      testsUpserted += 1;

      const sectionIdByExternalId = new Map<string, string>();
      const insertRows = paper.questions.map((question) => {
        const chapterId = chapterData.ids.get(question.chapterSlug);
        const sectionId = sectionIds.get(question.sectionCode);
        if (!chapterId) throw new Error(`Chapter ${question.chapterSlug} was not resolved.`);
        if (!sectionId) throw new Error(`Section ${question.sectionCode} was not resolved.`);
        sectionIdByExternalId.set(question.externalId, sectionId);
        return {
          externalId: question.externalId,
          chapterId,
          textEn: question.textEn,
          textHi: question.textHi,
          optionsEn: question.optionsEn,
          optionsHi: question.optionsHi,
          passageEn: null,
          passageHi: null,
          correctIndex: question.correctIndex,
          explanationEn: question.explanationEn,
          explanationHi: question.explanationHi,
          imageUrl: question.imageUrl,
          difficulty: question.difficulty,
          partDVariant: question.partDVariant,
          sourceExam: question.sourceExam,
          sourceDate: question.sourceDate,
          sourceShift: question.sourceShift,
          linksJson: question.links,
          status: 'published' as const,
          updatedAt: timestamp,
        };
      });

      await protectBankQuestions(tx, insertRows.map(row => row.externalId));
      const savedQuestions = await tx.insert(questions).values(insertRows).onConflictDoUpdate({
        target: questions.externalId,
        set: {
          chapterId: sql`excluded.chapter_id`,
          textEn: sql`excluded.text_en`,
          textHi: sql`excluded.text_hi`,
          optionsEn: sql`excluded.options_en`,
          optionsHi: sql`excluded.options_hi`,
          passageEn: sql`excluded.passage_en`,
          passageHi: sql`excluded.passage_hi`,
          correctIndex: sql`excluded.correct_index`,
          explanationEn: sql`excluded.explanation_en`,
          explanationHi: sql`excluded.explanation_hi`,
          imageUrl: sql`excluded.image_url`,
          difficulty: sql`excluded.difficulty`,
          partDVariant: sql`excluded.part_d_variant`,
          sourceExam: sql`excluded.source_exam`,
          sourceDate: sql`excluded.source_date`,
          sourceShift: sql`excluded.source_shift`,
          linksJson: sql`excluded.links_json`,
          status: sql`excluded.status`,
          updatedAt: sql`excluded.updated_at`,
        },
      }).returning({ id: questions.id, externalId: questions.externalId });
      questionsUpserted += savedQuestions.length;

      const questionIds = new Map(savedQuestions.map((question) => [question.externalId, question.id]));
      await tx.delete(mockTestQuestions).where(eq(mockTestQuestions.testId, test.id));
      const links = paper.questions.map((question, index) => {
        const savedId = questionIds.get(question.externalId);
        const sectionId = sectionIdByExternalId.get(question.externalId);
        if (!savedId) throw new Error(`Could not resolve question at position ${index + 1} in ${paper.testSlug}.`);
        if (!sectionId) throw new Error(`Could not resolve section for question at position ${index + 1} in ${paper.testSlug}.`);
        return { testId: test.id, questionId: savedId, sectionId, position: index + 1 };
      });
      await tx.insert(mockTestQuestions).values(links);
    }

    await tx.execute(sql`select public.capture_paper_versions(true)`);
    return {
      examId: exam.id,
      examCreated: exam.created,
      chaptersInserted: chapterData.inserted,
      testsUpserted,
      questionsUpserted,
    };
  });
}

async function revalidateRemote(siteUrl: string, adminSecret: string, slugs: readonly string[]): Promise<void> {
  const revalidateUrl = new URL('/api/admin/revalidate/', siteUrl);
  const failedSlugs: string[] = [];
  for (let offset = 0; offset < slugs.length; offset += 3) {
    await Promise.all(slugs.slice(offset, offset + 3).map(async (slug) => {
      try {
        const response = await fetch(revalidateUrl, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(20_000),
          headers: {
            'content-type': 'application/json',
            'x-admin-secret': adminSecret,
          },
          body: JSON.stringify({ tags: ['catalog', `mock:${slug}`] }),
        });
        if (!response.ok) failedSlugs.push(`${slug} (HTTP ${response.status})`);
      } catch {
        failedSlugs.push(`${slug} (request failed)`);
      }
    }));
  }
  if (failedSlugs.length) {
    throw new Error(`Database import committed. Retry cache revalidation for: ${failedSlugs.join(', ')}`);
  }
  console.info(`Revalidated catalog caches and refreshed ${slugs.length} paper caches.`);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  // Load .env files only for real applies so dry-run preflight stays secret-free.
  if (options.apply) loadEnvConfig(process.cwd());
  const inputPath = resolve(options.inputPath);
  const root = await findDatasetRoot(inputPath);
  const files = await resolvePaperFiles(inputPath, root);
  const imageBaseUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL;
  const papers = await loadPapers(root, files, imageBaseUrl);
  const summary = validateSscGdCollection(papers);

  console.info(
    `Preflight passed: ${summary.paperCount} papers, ${summary.shiftCount} shifts, `
    + `${summary.questionRows} question rows (${summary.englishQuestions} EN / ${summary.hindiQuestions} HI), `
    + `${summary.imageKeys.length} unique WebP image assets.`,
  );
  console.info(
    `Pair shapes: both80=${summary.pairShapes.both80}, en80hi60=${summary.pairShapes.en80hi60}, `
    + `en60hi80=${summary.pairShapes.en60hi80}, both60=${summary.pairShapes.both60}; `
    + `60Q papers=${summary.shortPapers.length}.`,
  );
  console.info(`Chapter metadata covers ${SSC_GD_CHAPTERS.length} canonical slugs; existing chapter rows are left untouched.`);

  if (!options.apply) {
    console.info('Preview only: no database writes performed. Re-run with --apply to import and publish.');
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required for a real import.');
  const db = createDb(databaseUrl);
  let result: Awaited<ReturnType<typeof importPapers>>;
  try {
    result = await importPapers(db, papers);
  } finally {
    await db.$client.end();
  }
  console.info(
    `Imported ${result.testsUpserted} published tests and ${result.questionsUpserted} question rows `
    + `(${result.examCreated ? 'created' : 'reused'} exam row, inserted ${result.chaptersInserted} new chapters).`,
  );

  if (options.skipRevalidate) {
    console.info('Skipped cache revalidation (--skip-revalidate).');
    return;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const host = new URL(databaseUrl).hostname;
  if (['localhost', '[::1]', '0.0.0.0'].includes(host) || /^127\./.test(host)
    || databaseUrl === process.env.TEST_DATABASE_URL) {
    console.info('Local or test database. Skipping cache revalidation.');
    return;
  }
  const adminSecret = process.env.ADMIN_IMPORT_SECRET;
  if (!siteUrl || !adminSecret) {
    console.warn('Set NEXT_PUBLIC_SITE_URL and ADMIN_IMPORT_SECRET to revalidate the imported catalog and paper caches.');
    return;
  }
  await revalidateRemote(siteUrl, adminSecret, papers.map((paper) => paper.testSlug));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
