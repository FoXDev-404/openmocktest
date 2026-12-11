import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { eq, sql } from 'drizzle-orm';
import { API_ROUTES } from '@/config/routes';
import { createDb } from '@/db/client';
import { chapters, examSections, exams, mockTestQuestions, mockTests, questions } from '@/db/schema';
import { validateDataset, type ImportDataset } from '@/lib/validators/dataset';

function* batches<T>(items: readonly T[]) {
  const batchSize = 500;
  for (let start = 0; start < items.length; start += batchSize) {
    yield items.slice(start, start + batchSize);
  }
}

function requiredId(ids: ReadonlyMap<string, string>, key: string): string {
  const id = ids.get(key);
  if (!id) throw new Error(`Could not resolve database ID for ${key}.`);
  return id;
}

async function importDataset(file: ImportDataset, databaseUrl: string, publish: boolean, total: number) {
  const db = createDb(databaseUrl);
  const now = new Date();
  try {
    return await db.transaction(async (tx) => {
      // Imports for this exam share a catalog and may rebuild the same paper.
      const [exam] = await tx.select({ id: exams.id }).from(exams)
        .where(eq(exams.slug, file.exam_slug)).for('update');
      if (!exam) throw new Error(`Exam ${file.exam_slug} must exist in the catalog before importing.`);

      const { test } = file;
      const sectionIds = new Map<string, string>();
      const catalogSections = await tx.select().from(examSections).where(eq(examSections.examId, exam.id));
      for (const [index, section] of test.sections.entries()) {
        const matching = catalogSections.filter((existing) => existing.code === section.code);
        const [existing] = matching;
        if (matching.length > 1 || (existing && existing.subjectKey !== section.subject_key)) {
          throw new Error(`Conflicting catalog section ${section.code} for ${file.exam_slug}.`);
        }
        if (existing) {
          sectionIds.set(section.code, existing.id);
          continue;
        }
        const [created] = await tx.insert(examSections).values({
          examId: exam.id,
          code: section.code,
          subjectKey: section.subject_key,
          nameEn: section.name_en,
          nameHi: section.name_hi,
          topicsEn: section.topics_en,
          topicsHi: section.topics_hi,
          sortOrder: index,
          questionCount: section.count,
        }).returning({ id: examSections.id });
        if (!created) throw new Error(`Could not create section ${section.code}.`);
        sectionIds.set(section.code, created.id);
      }

      const chapterIds = new Map<string, string>();
      const chapterRows = file.chapters.map((chapter, index) => ({
        slug: chapter.slug,
        subjectKey: chapter.subject_key,
        nameEn: chapter.name_en,
        nameHi: chapter.name_hi,
        sortOrder: index,
      })).sort((a, b) => a.slug.localeCompare(b.slug));
      for (const rows of batches(chapterRows)) {
        const saved = await tx.insert(chapters).values(rows).onConflictDoUpdate({
          target: chapters.slug,
          set: {
            subjectKey: sql`excluded.subject_key`,
            nameEn: sql`excluded.name_en`,
            nameHi: sql`excluded.name_hi`,
          },
        }).returning({ id: chapters.id, slug: chapters.slug });
        for (const row of saved) chapterIds.set(row.slug, row.id);
      }

      const testFields = {
        setSlug: test.set_slug,
        titleEn: test.title_en,
        titleHi: test.title_hi,
        kind: test.kind,
        durationSec: test.duration_sec,
        totalQuestions: total,
        totalMarks: (total * Math.round(test.marks_correct * 100) / 100).toFixed(2),
        marksCorrect: test.marks_correct.toFixed(2),
        marksWrong: test.marks_wrong.toFixed(2),
        cutoffJson: test.cutoff ?? null,
        youtubeUrl: test.youtube_url ?? null,
        chapterLinksJson: test.chapter_links ?? null,
      };
      const [paper] = await tx.insert(mockTests).values({
        ...testFields,
        examId: exam.id,
        slug: test.slug,
        isPublished: publish,
        publishedAt: publish ? now : null,
      }).onConflictDoUpdate({
        target: mockTests.slug,
        setWhere: eq(mockTests.examId, exam.id),
        set: {
          ...testFields,
          ...(publish ? {
            isPublished: true,
            publishedAt: sql`coalesce(${mockTests.publishedAt}, excluded.published_at)`,
          } : {}),
        },
      }).returning({ id: mockTests.id, isPublished: mockTests.isPublished });
      if (!paper) throw new Error(`Test slug ${test.slug} belongs to a different exam.`);

      const questionRows = file.questions.map((item) => ({
        externalId: item.external_id,
        chapterId: requiredId(chapterIds, item.chapter_slug),
        textEn: item.text.en,
        textHi: item.text.hi ?? null,
        optionsEn: item.options.en,
        optionsHi: item.options.hi ?? null,
        passageEn: item.passage?.en ?? null,
        passageHi: item.passage?.hi ?? null,
        explanationEn: item.explanation?.en ?? null,
        explanationHi: item.explanation?.hi ?? null,
        correctIndex: item.correct_index,
        imageUrl: item.image_url ?? null,
        difficulty: item.difficulty ?? null,
        partDVariant: item.part_d_variant ?? null,
        linksJson: item.links?.short || item.links?.doubt ? {
          short: item.links.short ?? undefined,
          doubt: item.links.doubt ?? undefined,
        } : null,
        sourceExam: item.source?.exam ?? null,
        sourceDate: item.source?.date ?? null,
        sourceShift: item.source?.shift ?? null,
        status: publish ? 'published' as const : 'draft' as const,
      })).sort((a, b) => a.externalId.localeCompare(b.externalId));

      const questionIds = new Map<string, string>();
      for (const rows of batches(questionRows)) {
        const saved = await tx.insert(questions).values(rows).onConflictDoUpdate({
          target: questions.externalId,
          set: {
            chapterId: sql`excluded.chapter_id`,
            textEn: sql`excluded.text_en`,
            textHi: sql`excluded.text_hi`,
            optionsEn: sql`excluded.options_en`,
            optionsHi: sql`excluded.options_hi`,
            passageEn: sql`excluded.passage_en`,
            passageHi: sql`excluded.passage_hi`,
            explanationEn: sql`excluded.explanation_en`,
            explanationHi: sql`excluded.explanation_hi`,
            correctIndex: sql`excluded.correct_index`,
            imageUrl: sql`excluded.image_url`,
            difficulty: sql`excluded.difficulty`,
            partDVariant: sql`excluded.part_d_variant`,
            linksJson: sql`excluded.links_json`,
            sourceExam: sql`excluded.source_exam`,
            sourceDate: sql`excluded.source_date`,
            sourceShift: sql`excluded.source_shift`,
            updatedAt: now,
            ...(publish ? { status: 'published' as const } : {}),
          },
        }).returning({ id: questions.id, externalId: questions.externalId, status: questions.status });
        if (paper.isPublished && saved.some((row) => row.status === 'draft')) {
          throw new Error('Adding draft questions to a published paper requires --publish.');
        }
        for (const row of saved) questionIds.set(row.externalId, row.id);
      }

      await tx.delete(mockTestQuestions).where(eq(mockTestQuestions.testId, paper.id));
      const links = file.questions.map((item, index) => ({
        testId: paper.id,
        questionId: requiredId(questionIds, item.external_id),
        sectionId: requiredId(sectionIds, item.section),
        position: index + 1,
      }));
      for (const rows of batches(links)) await tx.insert(mockTestQuestions).values(rows);
      return paper.isPublished;
    });
  } finally {
    await db.$client.end();
  }
}

async function revalidateCatalog(slug: string) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.ADMIN_IMPORT_SECRET;
  if (!siteUrl || !secret) {
    process.stderr.write('Warning: cache revalidation skipped. NEXT_PUBLIC_SITE_URL and ADMIN_IMPORT_SECRET are required.\n');
    return;
  }
  try {
    const url = new URL(API_ROUTES.adminRevalidate, siteUrl);
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-secret': secret },
      body: JSON.stringify({ tags: ['catalog', `mock:${slug}`] }),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) process.stderr.write(`Warning: cache revalidation returned HTTP ${response.status}.\n`);
  } catch {
    process.stderr.write('Warning: cache revalidation failed. The database import has committed.\n');
  }
}

async function main() {
  const { positionals, values } = parseArgs({
    options: { 'dry-run': { type: 'boolean' }, publish: { type: 'boolean' }, help: { type: 'boolean' } },
    allowPositionals: true,
  });
  const usage = 'Usage: npm run import -- <dataset.json> [--dry-run] [--publish]';
  if (values.help) {
    process.stdout.write(`${usage}\n`);
    return;
  }
  const [path] = positionals;
  if (!path || positionals.length !== 1) throw new Error(usage);

  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const input: unknown = JSON.parse(await readFile(path, 'utf8'));
  const parsed = validateDataset(input, process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      process.stderr.write(`${issue.path.join('.') || '$'}: ${issue.message}\n`);
    }
    process.exitCode = 1;
    return;
  }

  const file = parsed.data;
  const total = file.test.sections.reduce((sum, section) => sum + section.count, 0);
  const summary = `${file.test.slug}: ${file.questions.length} records, ${total} questions per attempt, ${file.chapters.length} chapters`;
  if (values['dry-run']) {
    process.stdout.write(`Dry run passed for ${summary}.\n`);
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required for a real import.');
  const published = await importDataset(file, databaseUrl, values.publish === true, total);
  process.stdout.write(`Imported ${summary} (${published ? 'published' : 'draft'}).\n`);
  await revalidateCatalog(file.test.slug);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Dataset import failed.'}\n`);
  process.exitCode = 1;
});
