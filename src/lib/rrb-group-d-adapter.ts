import { z } from 'zod';
import { sanitizeRichText } from '@/lib/sanitize';
import { RRB_GROUP_D_CHAPTERS } from '@/lib/rrb-group-d-chapters';
import type { ImportDataset } from '@/lib/validators/dataset';
import type { OptionIndex, SubjectKey } from '@/types/domain';

export const RRB_GROUP_D_DB_EXAM_SLUG = 'rrb-group-d';
export const RRB_GROUP_D_SOURCE_LABEL = 'RRB Group D CBT (2018–2025)';

export type RrbGroupDSectionCode = 'A' | 'B' | 'C' | 'D';

export const RRB_GROUP_D_SECTION_INFO = {
  A: { subjectKey: 'science', nameEn: 'General Science', nameHi: 'सामान्य विज्ञान' },
  B: { subjectKey: 'maths', nameEn: 'Mathematics', nameHi: 'गणित' },
  C: { subjectKey: 'reasoning', nameEn: 'General Intelligence & Reasoning', nameHi: 'सामान्य बुद्धिमत्ता और तर्कशक्ति' },
  D: { subjectKey: 'gk', nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता' },
} as const satisfies Record<RrbGroupDSectionCode, { subjectKey: SubjectKey; nameEn: string; nameHi: string }>;

/** The current RRB Group D pattern; historical papers can use older distributions. */
export const RRB_GROUP_D_SECTION_QUESTION_COUNTS = {
  A: 25,
  B: 25,
  C: 30,
  D: 20,
} as const satisfies Record<RrbGroupDSectionCode, number>;

const sourceLanguage = z.strictObject({
  question: z.string().trim().min(1),
  options: z.tuple([z.string().trim().min(1), z.string().trim().min(1), z.string().trim().min(1), z.string().trim().min(1)]),
  explanation: z.string().trim().min(1),
});

const sourceQuestion = z.strictObject({
  external_id: z.string().min(1),
  question_no: z.int().min(1).max(100),
  section_code: z.enum(['A', 'B', 'C', 'D']),
  chapter_slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  part_d_variant: z.null(),
  source_exam: z.string().trim().min(1),
  exam_date: z.iso.date(),
  shift_label: z.string().trim().min(1),
  en: sourceLanguage.nullable(),
  hi: sourceLanguage.nullable(),
  correct_index: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  difficulty: z.enum(['easy', 'medium', 'hard']).nullable(),
  image_key: z.string().regex(/^rrb-group-d-(?:2018|2019|2024|2025)-\d{4}-\d{2}-\d{2}-shift-[1-3]-(?:en|hi)\/rrb-group-d-(?:2018|2019|2024|2025)-\d{4}-\d{2}-\d{2}-shift-[1-3]-(?:en|hi)-q\d{3}\.webp$/).nullable(),
  yt_timestamp_sec: z.int().nonnegative().nullable(),
  yt_short_url: z.url({ protocol: /^https?$/ }).nullable(),
  fb_doubt_url: z.url({ protocol: /^https?$/ }).nullable(),
});

const sourcePaper = z.strictObject({
  exam_slug: z.string().regex(/^rrb-group-d-(?:2018|2019|2024|2025)$/),
  test_slug: z.string().regex(/^rrb-group-d-(?:2018|2019|2024|2025)-\d{4}-\d{2}-\d{2}-shift-[1-3]-(?:en|hi)$/),
  test_type: z.literal('full_pyq'),
  title_en: z.string().trim().min(1),
  title_hi: z.string().trim().min(1),
  total_questions: z.int().min(1).max(100),
  duration_minutes: z.int().positive(),
  marks_correct: z.literal(1),
  marks_wrong: z.literal(0.33),
  ur_cutoff_benchmark: z.record(z.string(), z.number().nonnegative()).nullable(),
  yt_full_solution_url: z.url({ protocol: /^https?$/ }).nullable(),
  fb_score_thread_url: z.url({ protocol: /^https?$/ }).nullable(),
  tg_pdf_url: z.url({ protocol: /^https?$/ }).nullable(),
  exam_shift_date: z.iso.date(),
  exam_shift_label: z.string().trim().min(1),
  questions: z.array(sourceQuestion).min(1).max(100),
}).superRefine((paper, ctx) => {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const language = paper.test_slug.endsWith('-hi') ? 'hi' : 'en';
  if (!paper.test_slug.startsWith(`${paper.exam_slug}-${paper.exam_shift_date}-shift-`)) {
    issue(['test_slug'], 'The paper slug must match its source exam and shift date.');
  }
  if (!paper.test_slug.endsWith(`-${language}`)) issue(['test_slug'], 'The paper slug must end with its source language.');
  if (paper.questions.length !== paper.total_questions) {
    issue(['total_questions'], `Expected ${paper.total_questions} questions, found ${paper.questions.length}.`);
  }

  const counts: Record<RrbGroupDSectionCode, number> = { A: 0, B: 0, C: 0, D: 0 };
  const seenNumbers = new Set<number>();
  const seenIds = new Set<string>();
  for (const [index, question] of paper.questions.entries()) {
    const path = ['questions', index];
    const hasEn = question.en !== null;
    const hasHi = question.hi !== null;
    if (hasEn === hasHi || (language === 'en') !== hasEn) {
      issue(path, `Each question must contain only the paper's ${language.toUpperCase()} content.`);
      continue;
    }
    if (question.external_id !== `${paper.test_slug}-q${String(question.question_no).padStart(3, '0')}`) {
      issue([...path, 'external_id'], 'The external ID must match the paper slug and question number.');
    }
    if (seenNumbers.has(question.question_no)) issue([...path, 'question_no'], 'Duplicate question number.');
    if (seenIds.has(question.external_id)) issue([...path, 'external_id'], 'Duplicate external ID.');
    seenNumbers.add(question.question_no);
    seenIds.add(question.external_id);
    if (question.exam_date !== paper.exam_shift_date) issue([...path, 'exam_date'], 'Question date must match the paper date.');
    if (question.shift_label !== paper.exam_shift_label) issue([...path, 'shift_label'], 'Question shift must match the paper shift.');

    counts[question.section_code] += 1;
    const chapter = RRB_GROUP_D_CHAPTERS[question.chapter_slug as keyof typeof RRB_GROUP_D_CHAPTERS];
    if (!chapter) issue([...path, 'chapter_slug'], `Unknown Group D chapter ${question.chapter_slug}.`);
    else if (chapter.section !== question.section_code) {
      issue([...path, 'chapter_slug'], `Chapter ${question.chapter_slug} belongs to Section ${chapter.section}, not ${question.section_code}.`);
    }
    if (question.image_key && question.image_key !== `${paper.test_slug}/${paper.test_slug}-q${String(question.question_no).padStart(3, '0')}.webp`) {
      issue([...path, 'image_key'], 'The image key must match this paper and question number.');
    }
  }
  for (const code of ['A', 'B', 'C', 'D'] as const) {
    if (counts[code] < 1) issue(['questions'], `Section ${code} must contain at least one question.`);
  }
});

export type AdaptedGroupDPaper = {
  dataset: ImportDataset;
  language: 'en' | 'hi';
  imageKeys: string[];
  sourceLabel: typeof RRB_GROUP_D_SOURCE_LABEL;
};

const DIFFICULTY = { easy: 1, medium: 2, hard: 3 } as const;

function escapeHtmlPreservingEntities(value: string): string {
  return value
    .replace(/&(?!(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);)/gi, '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function formatSourceText(value: string): string {
  const lines = value.split(/\r?\n/).map(escapeHtmlPreservingEntities);
  const html = lines.length > 1 ? `<p>${lines.join('<br />')}</p>` : (lines[0] ?? '');
  return sanitizeRichText(html).trim();
}

function publicImageUrl(imageKey: string | null, baseUrl: string | undefined): string | null {
  if (!imageKey) return null;
  if (!baseUrl) return `/${imageKey}`;
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return new URL(imageKey, normalizedBase).toString();
}

function questionChapterSlug(sourceSlug: string, section: RrbGroupDSectionCode): string {
  return section === 'A' ? `rrb-group-d-science-${sourceSlug}` : sourceSlug;
}

export function adaptRrbGroupDPaper(input: unknown, imageBaseUrl?: string): AdaptedGroupDPaper {
  const parsed = sourcePaper.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => `${issue.path.join('.') || '$'}: ${issue.message}`);
    throw new Error(`Invalid RRB Group D paper:\n${errors.join('\n')}`);
  }

  const paper = parsed.data;
  const language: 'en' | 'hi' = paper.test_slug.endsWith('-hi') ? 'hi' : 'en';
  const sectionCounts: Record<RrbGroupDSectionCode, number> = { A: 0, B: 0, C: 0, D: 0 };
  const usedChapterSlugs = new Set<string>();
  const imageKeys: string[] = [];
  const questions = paper.questions.map((question) => {
    const localized = question[language];
    if (!localized) throw new Error(`${paper.test_slug} Q${question.question_no}: missing ${language.toUpperCase()} content.`);
    const chapter = RRB_GROUP_D_CHAPTERS[question.chapter_slug as keyof typeof RRB_GROUP_D_CHAPTERS];
    if (!chapter) throw new Error(`${paper.test_slug} Q${question.question_no}: unknown chapter ${question.chapter_slug}.`);
    const chapterSlug = questionChapterSlug(question.chapter_slug, question.section_code);
    const text = formatSourceText(localized.question);
    const explanation = formatSourceText(localized.explanation);
    const options = localized.options.map(formatSourceText);
    if (!text || !explanation || options.some((option) => !option)) {
      throw new Error(`${paper.test_slug} Q${question.question_no}: content is empty after sanitization.`);
    }
    sectionCounts[question.section_code] += 1;
    usedChapterSlugs.add(chapterSlug);
    const sourceImage = question.image_key;
    const sourceImageName = sourceImage?.slice(sourceImage.indexOf('/') + 1) ?? null;
    const imageKey = sourceImageName ? `images/rrb-group-d-v16/${paper.test_slug}/${sourceImageName}` : null;
    if (imageKey) imageKeys.push(imageKey);

    return {
      external_id: question.external_id,
      section: question.section_code,
      chapter_slug: chapterSlug,
      text: { en: language === 'en' ? text : null, hi: language === 'hi' ? text : null },
      options: {
        en: language === 'en' ? options as [string, string, string, string] : null,
        hi: language === 'hi' ? options as [string, string, string, string] : null,
      },
      correct_index: question.correct_index as OptionIndex,
      explanation: { en: language === 'en' ? explanation : null, hi: language === 'hi' ? explanation : null },
      passage: null,
      image_url: publicImageUrl(imageKey, imageBaseUrl),
      difficulty: question.difficulty ? DIFFICULTY[question.difficulty] : null,
      part_d_variant: null,
      links: question.yt_short_url || question.fb_doubt_url
        ? {
          ...(question.yt_short_url ? { short: question.yt_short_url } : {}),
          ...(question.fb_doubt_url ? { doubt: question.fb_doubt_url } : {}),
        }
        : null,
      source: { exam: question.source_exam, date: question.exam_date, shift: question.shift_label },
    };
  });

  const chapters = [...usedChapterSlugs].map((slug) => {
    const sourceSlug = slug.startsWith('rrb-group-d-science-') ? slug.slice('rrb-group-d-science-'.length) : slug;
    const chapter = RRB_GROUP_D_CHAPTERS[sourceSlug as keyof typeof RRB_GROUP_D_CHAPTERS];
    if (!chapter) throw new Error(`${paper.test_slug}: chapter metadata missing for ${sourceSlug}.`);
    const section = chapter.section as RrbGroupDSectionCode;
    return {
      slug,
      subject_key: RRB_GROUP_D_SECTION_INFO[section].subjectKey,
      name_en: chapter.nameEn,
      name_hi: chapter.nameHi,
    };
  });

  const sections = (['A', 'B', 'C', 'D'] as const).map((code) => {
    const info = RRB_GROUP_D_SECTION_INFO[code];
    const topics = Object.values(RRB_GROUP_D_CHAPTERS).filter((chapter) => chapter.section === code);
    return {
      code,
      subject_key: info.subjectKey,
      name_en: info.nameEn,
      name_hi: info.nameHi,
      topics_en: topics.map((chapter) => chapter.nameEn).join(', '),
      topics_hi: topics.map((chapter) => chapter.nameHi).join(', '),
      count: sectionCounts[code],
    };
  });

  const dataset: ImportDataset = {
    schema_version: 1,
    exam_slug: RRB_GROUP_D_DB_EXAM_SLUG,
    chapters,
    test: {
      slug: paper.test_slug,
      set_slug: paper.test_slug.slice(`${RRB_GROUP_D_DB_EXAM_SLUG}-`.length),
      kind: 'pyq_shift',
      title_en: paper.title_en,
      title_hi: paper.title_hi,
      duration_sec: paper.duration_minutes * 60,
      language,
      marks_correct: paper.marks_correct,
      marks_wrong: Number((1 / 3).toFixed(10)),
      cutoff: paper.ur_cutoff_benchmark,
      youtube_url: paper.yt_full_solution_url,
      chapter_links: {},
      sections,
    },
    questions,
  };

  return { dataset, language, imageKeys, sourceLabel: RRB_GROUP_D_SOURCE_LABEL };
}
