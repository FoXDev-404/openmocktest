import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, relative, resolve, sep } from 'node:path';
import { protectBankQuestions, protectManagedPapers } from '../../src/db/question-import';
import { and, eq, inArray, like, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import { createDb, type DbClient } from '@/db/client';
import {
  catalogBuilds,
  catalogEvents,
  chapters,
  dailyQuizzes,
  examSections,
  exams,
  mockTestQuestions,
  mockTests,
  questions,
  staffMembers,
  testAttempts,
} from '@/db/schema';
import { verifiedGoogle } from '@/db/verified-google';
import { revalidatePublicCaches } from './revalidate-public-caches';
import type { CatalogEntry } from '@/lib/catalog-admin';
import { adaptNtpcPaper, type AdaptedNtpcPaper } from '@/lib/dataset-adapter';
import {
  adaptRrbGroupDPaper,
  RRB_GROUP_D_DB_EXAM_SLUG,
  RRB_GROUP_D_SECTION_QUESTION_COUNTS,
  RRB_GROUP_D_SOURCE_LABEL,
  type AdaptedGroupDPaper,
} from '@/lib/rrb-group-d-adapter';
import { validateDataset } from '@/lib/validators/dataset';
import type { SubjectKey } from '@/types/domain';

const DEFAULT_DATASET = 'data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean';
const SOURCE_PAPER_PATH = /^papers[\\/](English|Hindi)[\\/][^\\/]+\.json$/i;
const NTPC_SHIFT_PREFIX = 'rrb-ntpc-graduate-2026-';

type CliOptions = {
  dryRun: boolean;
  publish: boolean;
  activateGroupD: boolean;
  replaceNtpc: boolean;
  revalidateOnly: boolean;
  inputPath: string;
};

type AdaptedImportPaper = AdaptedNtpcPaper | AdaptedGroupDPaper;
type ImportTransaction = Parameters<Parameters<DbClient['transaction']>[0]>[0];

async function recordGroupDDirectActivation(tx: ImportTransaction, exam: typeof exams.$inferSelect) {
  if (exam.isActive) return;
  const [existingEvent] = await tx.select({ id: catalogEvents.id }).from(catalogEvents)
    .where(and(eq(catalogEvents.targetId, exam.id), sql`${catalogEvents.content}->>'kind'='exam'`)).limit(1);
  if (existingEvent) throw new Error('RRB Group D already has a catalog review event; refusing a second direct release.');
  const owners = await tx.select({ userId: staffMembers.userId }).from(staffMembers)
    .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
    .where(and(eq(staffMembers.role, 'super_admin'), verifiedGoogle));
  const owner = owners[0];
  if (owners.length !== 1 || !owner) throw new Error('Expected exactly one verified Google Super Admin for the direct release.');

  const current: CatalogEntry = { kind: 'exam', ...exam };
  const content: CatalogEntry = { ...current, isActive: true };
  const baseline = createHash('sha256').update(JSON.stringify(current)).digest('hex');
  const events = await tx.insert(catalogEvents).values([
    { targetId: exam.id, sequence: 1, actorId: owner.userId, authorId: owner.userId,
      action: 'save', content, baseline },
    { targetId: exam.id, sequence: 2, actorId: owner.userId, authorId: owner.userId,
      action: 'direct', content, baseline },
  ]).returning({ id: catalogEvents.id, action: catalogEvents.action });
  const directEvent = events.find(event => event.action === 'direct');
  if (!directEvent) throw new Error('Super Admin direct release event was not stored.');
  await tx.update(exams).set({ isActive: true }).where(eq(exams.id, exam.id));
  await tx.insert(catalogBuilds).values({ eventId: directEvent.id });
}

function parseArgs(args: string[]): CliOptions {
  const dryRun = args.includes('--dry-run');
  const publish = args.includes('--publish');
  const activateGroupD = args.includes('--activate-group-d');
  const replaceNtpc = args.includes('--replace-ntpc');
  const revalidateOnly = args.includes('--revalidate-only');
  const inputPath = args.find((arg) => !arg.startsWith('-')) ?? DEFAULT_DATASET;
  if (dryRun && publish) throw new Error('--dry-run and --publish cannot be used together.');
  if (revalidateOnly && (dryRun || publish || activateGroupD || replaceNtpc)) {
    throw new Error('--revalidate-only cannot be combined with import or publish options.');
  }
  if (activateGroupD && !publish) throw new Error('--activate-group-d requires --publish.');
  if (activateGroupD && replaceNtpc) throw new Error('--activate-group-d cannot be combined with --replace-ntpc.');
  if (replaceNtpc && !dryRun && !publish) throw new Error('--replace-ntpc requires --publish or --dry-run.');
  return { dryRun, publish, activateGroupD, replaceNtpc, revalidateOnly, inputPath };
}

async function findDatasetRoot(startPath: string): Promise<string | null> {
  let current = (await stat(startPath)).isDirectory() ? startPath : dirname(startPath);
  while (true) {
    if (existsSync(resolve(current, 'papers'))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

async function collectJsonFiles(directory: string): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectJsonFiles(path));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.json')) {
      files.push(path);
    }
  }
  return files;
}

async function resolvePaperFiles(inputPath: string, root: string | null): Promise<string[]> {
  const input = resolve(inputPath);
  const details = await stat(input);
  if (!details.isDirectory()) return [input];
  if (!root) throw new Error('Pass a dataset root directory or one dataset JSON file.');
  const files = await collectJsonFiles(input);
  const paperFiles = files
    .filter((file) => SOURCE_PAPER_PATH.test(relative(root, file)))
    .sort((a, b) => a.localeCompare(b));
  if (paperFiles.length === 0) {
    throw new Error(`No source papers found under ${inputPath}; expected JSON files under papers\\English\\ or papers\\Hindi\\.`);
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

function validateNtpcReplacement(papers: readonly AdaptedImportPaper[], imageCount: number) {
  const shiftLanguages = new Map<string, Set<string>>();
  for (const { dataset, language } of papers) {
    const slug = dataset.test.slug;
    if (dataset.exam_slug !== 'rrb-ntpc' || dataset.test.kind !== 'pyq_shift' || !language
      || !/^rrb-ntpc-graduate-2026-\d{2}-\d{2}-shift-[1-3]-(?:en|hi)$/.test(slug)
      || !slug.endsWith(`-${language}`) || dataset.questions.length !== 100
      || dataset.questions.some((question) => !question.external_id.startsWith(`${slug}-`))) {
      throw new Error(`--replace-ntpc requires a complete native 2026 NTPC shift collection. Unexpected paper: ${slug}.`);
    }
    const shift = slug.slice(0, -3);
    const languages = shiftLanguages.get(shift) ?? new Set<string>();
    languages.add(language);
    shiftLanguages.set(shift, languages);
  }
  if (papers.length !== 48 || shiftLanguages.size !== 24 || [...shiftLanguages.values()].some((pair) => pair.size !== 2) || imageCount !== 12) {
    throw new Error('--replace-ntpc requires 24 English/Hindi shift pairs with 100 questions each and exactly 12 diagrams.');
  }
}

function validateCollection(papers: readonly AdaptedImportPaper[]): {
  questionCount: number;
  imageKeys: Set<string>;
} {
  const externalIds = new Set<string>();
  const chapterSubjects = new Map<string, string>();
  const testSlugs = new Set<string>();
  const imageKeys = new Set<string>();
  let questionCount = 0;

  for (const { dataset, imageKeys: paperImages } of papers) {
    if (testSlugs.has(dataset.test.slug)) throw new Error(`Duplicate test slug: ${dataset.test.slug}`);
    testSlugs.add(dataset.test.slug);
    for (const chapter of dataset.chapters) {
      const previousSubject = chapterSubjects.get(chapter.slug);
      if (previousSubject && previousSubject !== chapter.subject_key) {
        throw new Error(`Chapter ${chapter.slug} is assigned to conflicting subjects: ${previousSubject}, ${chapter.subject_key}.`);
      }
      chapterSubjects.set(chapter.slug, chapter.subject_key);
    }
    for (const question of dataset.questions) {
      if (externalIds.has(question.external_id)) throw new Error(`Duplicate external question ID: ${question.external_id}`);
      externalIds.add(question.external_id);
      questionCount += 1;
    }
    for (const imageKey of paperImages) imageKeys.add(imageKey);
  }

  return { questionCount, imageKeys };
}

async function loadPapers(root: string | null, files: readonly string[], imageBaseUrl?: string) {
  const papers: AdaptedImportPaper[] = [];
  for (const file of files) {
    let input: unknown;
    try {
      input = JSON.parse(await readFile(file, 'utf8')) as unknown;
    } catch (error) {
      throw new Error(`Unable to parse ${relative(root ?? process.cwd(), file)}: ${error instanceof Error ? error.message : String(error)}`);
    }

    const sourcePaper = input !== null
      && typeof input === 'object'
      && 'test_slug' in input;
    let adapted: AdaptedImportPaper;
    if (sourcePaper) {
      if (!root) throw new Error(`${relative(process.cwd(), file)} is a native paper; its dataset root is required to verify image files.`);
      const sourceExam = input !== null && typeof input === 'object' && 'exam_slug' in input
        && typeof input.exam_slug === 'string' ? input.exam_slug : '';
      adapted = sourceExam.startsWith('rrb-group-d-')
        ? adaptRrbGroupDPaper(input, imageBaseUrl)
        : adaptNtpcPaper(input, imageBaseUrl);
    } else {
      const normalized = validateDataset(input, imageBaseUrl);
      if (!normalized.success) {
        const errors = normalized.error.issues.map((issue) =>
          `${issue.path.join('.') || '$'}: ${issue.message}`);
        throw new Error(`${relative(process.cwd(), file)} failed normalized validation:\n${errors.join('\n')}`);
      }
      adapted = {
        dataset: normalized.data,
        language: normalized.data.test.language ?? null,
        imageKeys: [],
      };
    }
    const validation = validateDataset(adapted.dataset, imageBaseUrl);
    if (!validation.success) {
      const errors = validation.error.issues.map((issue) =>
        `${issue.path.join('.') || '$'}: ${issue.message}`);
      throw new Error(`${relative(root ?? process.cwd(), file)} failed normalized validation:\n${errors.join('\n')}`);
    }
    if (root) {
      for (const imageKey of adapted.imageKeys) checkImagePath(root, imageKey);
    }
    papers.push({ ...adapted, dataset: validation.data });
  }
  return papers;
}

async function ensureSections(
  tx: Parameters<Parameters<DbClient['transaction']>[0]>[0],
  examId: string,
  paper: AdaptedImportPaper,
): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const [sortOrder, section] of paper.dataset.test.sections.entries()) {
    const questionCount = paper.dataset.exam_slug === RRB_GROUP_D_DB_EXAM_SLUG
      ? RRB_GROUP_D_SECTION_QUESTION_COUNTS[section.code]
      : section.count;
    const found = await tx.select({
      id: examSections.id,
      subjectKey: examSections.subjectKey,
    }).from(examSections).where(and(
      eq(examSections.examId, examId),
      eq(examSections.code, section.code),
    ));
    if (found.length > 1) {
      throw new Error(`Multiple existing exam sections use code ${section.code} for ${paper.dataset.exam_slug}.`);
    }
    const [existing] = found;
    if (existing && existing.subjectKey !== section.subject_key) {
      throw new Error(`Existing ${paper.dataset.exam_slug} section ${section.code} has subject ${existing.subjectKey}, expected ${section.subject_key}.`);
    }
    if (existing) {
      ids.set(section.code, existing.id);
      if (paper.dataset.test.slug.startsWith('rrb-ntpc-undergraduate-')) continue;
      await tx.update(examSections).set({
        subjectKey: section.subject_key,
        nameEn: section.name_en,
        nameHi: section.name_hi,
        topicsEn: section.topics_en,
        topicsHi: section.topics_hi,
        questionCount,
        sortOrder,
      }).where(eq(examSections.id, existing.id));
    } else {
      const [created] = await tx.insert(examSections).values({
        examId,
        code: section.code,
        subjectKey: section.subject_key,
        nameEn: section.name_en,
        nameHi: section.name_hi,
        topicsEn: section.topics_en,
        topicsHi: section.topics_hi,
        questionCount,
        sortOrder,
      }).returning({ id: examSections.id });
      if (!created) throw new Error(`Could not create exam section ${section.code}.`);
      ids.set(section.code, created.id);
    }
  }
  return ids;
}

async function importPapers(
  db: ReturnType<typeof createDb>,
  papers: readonly AdaptedImportPaper[],
  publish: boolean,
  activateGroupD: boolean,
  replaceNtpc: boolean,
): Promise<{ retiredSlugs: string[]; publicDataChanged: boolean }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    await protectManagedPapers(tx, papers.map(paper => paper.dataset.test.slug));
    const examSlug = papers[0]?.dataset.exam_slug ?? 'rrb-ntpc';
    let [exam] = await tx.select().from(exams)
      .where(eq(exams.slug, examSlug))
      .for('update');
    if (!exam && examSlug === RRB_GROUP_D_DB_EXAM_SLUG) {
      const [order] = await tx.select({ sortOrder: sql<number>`coalesce(max(${exams.sortOrder}), 0)` }).from(exams);
      const [created] = await tx.insert(exams).values({
        slug: RRB_GROUP_D_DB_EXAM_SLUG,
        nameEn: 'RRB Group D',
        nameHi: 'आरआरबी ग्रुप डी',
        groupName: 'Railways',
        defaultDurationSec: 5400,
        defaultMarksCorrect: '1.00',
        defaultMarksWrong: '0.33',
        isActive: false,
        sortOrder: Number(order?.sortOrder ?? 0) + 1,
      }).onConflictDoNothing({ target: exams.slug }).returning();
      if (created) exam = created;
      else {
        const [concurrent] = await tx.select().from(exams)
          .where(eq(exams.slug, examSlug)).for('update');
        if (concurrent) exam = concurrent;
      }
    }
    if (!exam) throw new Error(`${examSlug} exam row is missing; add its catalog entry before importing.`);
    if (activateGroupD && examSlug !== RRB_GROUP_D_DB_EXAM_SLUG) {
      throw new Error('--activate-group-d can only be used with the RRB Group D source.');
    }
    const publicDataChanged = exam.isActive || activateGroupD;

    const firstPaper = papers[0];
    if (!firstPaper) throw new Error('The import collection is empty.');
    const sectionIds = await ensureSections(tx, exam.id, firstPaper);
    const allChapters = new Map<string, { subjectKey: SubjectKey; nameEn: string; nameHi: string }>();
    for (const paper of papers) {
      for (const chapter of paper.dataset.chapters) {
        if (!allChapters.has(chapter.slug)) {
          allChapters.set(chapter.slug, {
            subjectKey: chapter.subject_key,
            nameEn: chapter.name_en,
            nameHi: chapter.name_hi,
          });
        }
      }
    }
    const chapterEntries = [...allChapters.entries()];
    const chapterSlugs = chapterEntries.map(([slug]) => slug);
    const existingChapters = chapterSlugs.length
      ? await tx.select({
        id: chapters.id,
        slug: chapters.slug,
        subjectKey: chapters.subjectKey,
      }).from(chapters).where(inArray(chapters.slug, chapterSlugs))
      : [];
    const existingBySlug = new Map(existingChapters.map((chapter) => [chapter.slug, chapter]));
    for (const [slug, chapter] of chapterEntries) {
      const existing = existingBySlug.get(slug);
      if (existing && existing.subjectKey !== chapter.subjectKey) {
        throw new Error(`Existing chapter ${slug} has subject ${existing.subjectKey}, expected ${chapter.subjectKey}.`);
      }
    }

    const missingChapters = chapterEntries.filter(([slug]) => !existingBySlug.has(slug))
      .map(([slug, chapter], sortOrder) => ({
        slug,
        subjectKey: chapter.subjectKey,
        nameEn: chapter.nameEn,
        nameHi: chapter.nameHi,
        sortOrder,
      }));
    if (missingChapters.length) {
      await tx.insert(chapters).values(missingChapters).onConflictDoNothing({ target: chapters.slug });
    }
    const chapterRows = await tx.select({
      id: chapters.id,
      slug: chapters.slug,
    }).from(chapters).where(inArray(chapters.slug, chapterSlugs));
    const chapterIds = new Map(chapterRows.map((chapter) => [chapter.slug, chapter.id]));

    for (const paper of papers) {
      const dataset = paper.dataset;
      const questionCount = dataset.questions.length;
      const totalMarks = questionCount * dataset.test.marks_correct;
      const timestamp = new Date();
      const testValues = {
        examId: exam.id,
        slug: dataset.test.slug,
        setSlug: dataset.test.set_slug,
        language: dataset.test.language ?? null,
        titleEn: dataset.test.title_en,
        titleHi: dataset.test.title_hi,
        kind: dataset.test.kind,
        durationSec: dataset.test.duration_sec,
        totalQuestions: questionCount,
        totalMarks: totalMarks.toFixed(2),
        marksCorrect: dataset.test.marks_correct.toFixed(2),
        marksWrong: dataset.test.marks_wrong.toFixed(10),
        cutoffJson: dataset.test.cutoff ?? null,
        youtubeUrl: dataset.test.youtube_url ?? null,
        chapterLinksJson: dataset.test.chapter_links ?? null,
        sourceLabel: paper.sourceLabel ?? (dataset.exam_slug === RRB_GROUP_D_DB_EXAM_SLUG
          ? RRB_GROUP_D_SOURCE_LABEL
          : 'RRB NTPC Graduate CBT-1 (CEN 06/2025)'),
      };
      const testUpdate = {
        ...testValues,
        ...(publish ? {
          isPublished: true,
          publishedAt: sql`coalesce(${mockTests.publishedAt}, excluded.published_at)`,
        } : {}),
      };
      const [test] = await tx.insert(mockTests).values({
        ...testValues,
        isPublished: publish,
        publishedAt: publish ? timestamp : null,
      }).onConflictDoUpdate({
        target: mockTests.slug,
        setWhere: eq(mockTests.examId, exam.id),
        set: testUpdate,
      }).returning({ id: mockTests.id, isPublished: mockTests.isPublished });
      if (!test) throw new Error(`Could not save paper ${dataset.test.slug}.`);

      const sectionIdByExternalId = new Map<string, string>();
      const insertRows = dataset.questions.map((question) => {
        const chapterId = chapterIds.get(question.chapter_slug);
        const sectionId = sectionIds.get(question.section);
        if (!chapterId) throw new Error(`Chapter ${question.chapter_slug} was not resolved.`);
        if (!sectionId) throw new Error(`Section ${question.section} was not resolved.`);
        sectionIdByExternalId.set(question.external_id, sectionId);
        const shortLink = question.links?.short;
        const doubtLink = question.links?.doubt;
        return {
          externalId: question.external_id,
          chapterId,
          textEn: question.text.en ?? null,
          textHi: question.text.hi ?? null,
          optionsEn: question.options.en ?? null,
          optionsHi: question.options.hi ?? null,
          passageEn: question.passage?.en ?? null,
          passageHi: question.passage?.hi ?? null,
          correctIndex: question.correct_index,
          explanationEn: question.explanation?.en ?? null,
          explanationHi: question.explanation?.hi ?? null,
          imageUrl: question.image_url ?? null,
          difficulty: question.difficulty ?? null,
          partDVariant: question.part_d_variant ?? null,
          sourceExam: question.source?.exam ?? null,
          sourceDate: question.source?.date ?? null,
          sourceShift: question.source?.shift ?? null,
          linksJson: shortLink || doubtLink
            ? {
              ...(shortLink ? { short: shortLink } : {}),
              ...(doubtLink ? { doubt: doubtLink } : {}),
            }
            : null,
          status: publish ? 'published' as const : 'draft' as const,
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
          updatedAt: sql`excluded.updated_at`,
          ...(publish ? { status: sql`excluded.status` } : {}),
        },
      }).returning({ id: questions.id, externalId: questions.externalId, status: questions.status });
      const questionIds = new Map(savedQuestions.map((question) => [question.externalId, question.id]));
      if (test.isPublished && savedQuestions.some((question) => question.status === 'draft')) {
        throw new Error('Adding draft questions to a published paper requires --publish.');
      }

      await tx.delete(mockTestQuestions).where(eq(mockTestQuestions.testId, test.id));
      const links = dataset.questions.map((question, index) => {
        const savedId = questionIds.get(dataset.questions[index]?.external_id ?? '');
        const sectionId = sectionIdByExternalId.get(question.external_id);
        if (!savedId) throw new Error(`Could not resolve question at position ${index + 1} in ${dataset.test.slug}.`);
        if (!sectionId) throw new Error(`Could not resolve section for question at position ${index + 1} in ${dataset.test.slug}.`);
        return { testId: test.id, questionId: savedId, sectionId, position: index + 1 };
      });
      await tx.insert(mockTestQuestions).values(links);
    }

    if (!replaceNtpc) {
      await tx.execute(sql`select public.capture_paper_versions(true)`);
      if (activateGroupD) await recordGroupDDirectActivation(tx, exam);
      return { retiredSlugs: [], publicDataChanged };
    }

    const incomingTests = new Set(papers.map(({ dataset }) => dataset.test.slug));
    const shifts = await tx.select({ id: mockTests.id, slug: mockTests.slug }).from(mockTests)
      .where(and(eq(mockTests.examId, exam.id), eq(mockTests.kind, 'pyq_shift'), like(mockTests.slug, `${NTPC_SHIFT_PREFIX}%`)));
    const retiredTests = shifts.filter(({ slug }) => !incomingTests.has(slug));
    if (retiredTests.length) {
      // Existing attempt foreign keys prevent removal of a paper with saved attempts.
      await tx.delete(mockTests).where(inArray(mockTests.id, retiredTests.map(({ id }) => id)));
    }

    const incomingQuestions = new Set(papers.flatMap(({ dataset }) => dataset.questions.map((question) => question.external_id)));
    const previousQuestions = await tx.select({ id: questions.id, externalId: questions.externalId }).from(questions)
      .where(like(questions.externalId, `${NTPC_SHIFT_PREFIX}%`));
    const retiredQuestionIds = previousQuestions.filter(({ externalId }) => !incomingQuestions.has(externalId)).map(({ id }) => id);
    if (retiredQuestionIds.length) {
      await protectBankQuestions(tx, previousQuestions.filter(q => !incomingQuestions.has(q.externalId)).map(q => q.externalId));
      const ids = sql.join(retiredQuestionIds.map((id) => sql`${id}`), sql`, `);
      const used = await tx.execute(sql`
        select 1 from ${testAttempts} where ${testAttempts.responsesJson} ?| array[${ids}]::text[]
        union all
        select 1 from ${dailyQuizzes} where ${dailyQuizzes.questionIds} && array[${ids}]::uuid[]
        limit 1
      `);
      if (used.length) throw new Error('A retired NTPC question is referenced by saved attempts or a daily quiz. The replacement was rolled back.');
      // Remaining question foreign keys protect bookmarks and other tests, including drills.
      await tx.delete(questions).where(inArray(questions.id, retiredQuestionIds));
    }
    await tx.execute(sql`select public.capture_paper_versions(true)`);
    return { retiredSlugs: retiredTests.map(({ slug }) => slug), publicDataChanged };
  });
}

async function main() {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  if (existsSync('.env')) process.loadEnvFile('.env');

  const options = parseArgs(process.argv.slice(2));
  const inputPath = resolve(options.inputPath);
  const root = await findDatasetRoot(inputPath);
  const files = await resolvePaperFiles(inputPath, root);
  const imageBaseUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL;
  const papers = await loadPapers(root, files, imageBaseUrl);
  const collection = validateCollection(papers);
  if (options.activateGroupD && (papers.length !== 477 || collection.questionCount !== 45660 ||
      papers.some(paper => paper.dataset.exam_slug !== RRB_GROUP_D_DB_EXAM_SLUG))) {
    throw new Error('--activate-group-d requires the complete audited v16 collection (477 papers, 45,660 questions).');
  }
  if (options.replaceNtpc) validateNtpcReplacement(papers, collection.imageKeys.size);

  console.info(`Preflight passed: ${papers.length} papers, ${collection.questionCount} questions, ${collection.imageKeys.size} unique image assets.`);
  if (papers.some((paper) => paper.language !== null)) {
    console.info(`Source language keys are kept in separate tests; wrong answers retain the source index and use ${papers[0]?.dataset.test.marks_wrong} stored penalty marks.`);
  }

  if (options.dryRun) {
    console.info('Dry run only: no database writes performed.');
    if (collection.imageKeys.size) {
      console.info(imageBaseUrl
        ? 'Image files exist locally. This preflight does not check the configured image host.'
        : 'Image files exist locally and will use the bundled /images paths.');
    }
    return;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const adminSecret = process.env.ADMIN_IMPORT_SECRET;
  if (options.revalidateOnly) {
    if (!siteUrl || !adminSecret) {
      throw new Error('NEXT_PUBLIC_SITE_URL and ADMIN_IMPORT_SECRET are required for cache revalidation.');
    }
    await revalidatePublicCaches(siteUrl, adminSecret, papers.map(({ dataset }) => dataset.test.slug));
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required for a real import.');
  const db = createDb(databaseUrl);
  let result: { retiredSlugs: string[]; publicDataChanged: boolean };
  try {
    result = await importPapers(db, papers, options.publish, options.activateGroupD, options.replaceNtpc);
  } finally {
    await db.$client.end();
  }
  console.info(`Imported ${papers.length} papers transactionally${options.publish ? ' and published them' : ' as drafts'}.`);
  if (!result.publicDataChanged) {
    console.info('Inactive exam draft import: no public data changed; cache revalidation skipped.');
    return;
  }

  const host = new URL(databaseUrl).hostname;
  if (['localhost', '[::1]', '0.0.0.0'].includes(host) || /^127\./.test(host) ||
      databaseUrl === process.env.TEST_DATABASE_URL) {
    console.info('Local or test database. Skipping cache revalidation.');
    return;
  }
  if (!siteUrl || !adminSecret) {
    console.warn('Set NEXT_PUBLIC_SITE_URL and ADMIN_IMPORT_SECRET to revalidate the imported catalog and paper caches.');
    return;
  }
  const slugs = [...papers.map(({ dataset }) => dataset.test.slug), ...result.retiredSlugs];
  await revalidatePublicCaches(siteUrl, adminSecret, slugs);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
