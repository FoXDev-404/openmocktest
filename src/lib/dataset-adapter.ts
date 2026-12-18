import { z } from 'zod';
import type { ImportDataset } from '@/lib/validators/dataset';

const localizedSourceQuestion = z.object({
  question: z.string().trim().min(1),
  options: z.tuple([z.string(), z.string(), z.string(), z.string()]),
  explanation: z.string().trim().min(1),
});

const imageKey = z.string().regex(/^images\/[a-z0-9-]+\/q\d{3}\.png$/);

const sourceQuestion = z.object({
  external_id: z.string().min(1),
  question_no: z.int().min(1).max(100),
  section_code: z.enum(['A', 'B', 'C']),
  chapter_slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  source_exam: z.string().min(1),
  exam_date: z.iso.date(),
  shift_label: z.string().min(1),
  difficulty: z.int().nullable(),
  part_d_variant: z.enum(['hindi', 'english']).nullable(),
  en: localizedSourceQuestion.nullable(),
  hi: localizedSourceQuestion.nullable(),
  correct_index: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  image_key: imageKey.nullable(),
  yt_short_url: z.url().nullable(),
  fb_doubt_url: z.url().nullable(),
});

const sourceLabels = {
  'rrb-ntpc-graduate': 'RRB NTPC Graduate CBT-1 (CEN 06/2025)',
  'rrb-ntpc-undergraduate': 'RRB NTPC Undergraduate CBT-1 (CEN 06/2024)',
} as const;

const sourcePaper = z.object({
  exam_slug: z.enum(['rrb-ntpc-graduate', 'rrb-ntpc-undergraduate']),
  test_slug: z.string().regex(/^rrb-ntpc-(?:graduate|undergraduate)-\d{4}-\d{2}-\d{2}-shift-[1-3]-(en|hi)$/),
  title_en: z.string().trim().min(1),
  title_hi: z.string().trim().min(1),
  total_questions: z.literal(100),
  duration_minutes: z.int().positive(),
  marks_correct: z.number().positive(),
  marks_wrong: z.number().positive(),
  exam_shift_date: z.iso.date(),
  exam_shift_label: z.string().min(1),
  yt_full_solution_url: z.url().nullable(),
  ur_cutoff_benchmark: z.record(z.string(), z.number().nonnegative()).nullable(),
  questions: z.array(sourceQuestion).length(100),
}).refine((paper) => paper.test_slug.startsWith(`${paper.exam_slug}-${paper.exam_shift_date}-`), {
  path: ['test_slug'],
  message: 'The paper slug must match its source exam and shift date.',
});

const sectionInfo = {
  A: { subject: 'reasoning', en: 'Reasoning', hi: 'तर्कशक्ति एवं सामान्य बुद्धिमत्ता' },
  B: { subject: 'maths', en: 'Mathematics', hi: 'गणित' },
  C: { subject: 'gk', en: 'General Awareness', hi: 'सामान्य जागरूकता' },
} as const;

function titleFromSlug(slug: string): string {
  return slug.split('-').map((part) => part.length > 0
    ? `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`
    : part).join(' ');
}

function publicImageUrl(imageKey: string | null, baseUrl: string | undefined): string | null {
  if (!imageKey) return null;
  if (!baseUrl) return `/${imageKey}`;
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return new URL(imageKey, normalizedBase).toString();
}

/** Native NTPC fields are plain text with explicit line breaks. */
function formatNtpcText(value: string): string {
  // Remove stray zero-width spacing and joiners inside ASCII identifiers.
  // Keep Devanagari joiners for intentional conjunct and half-letter rendering.
  const clean = value
    .replace(/[\u200b\ufeff]/gu, '')
    .replace(/(?<=[\x20-\x7e])[\u200c\u200d](?=[\x20-\x7e])/gu, '');
  const lines = clean.split(/<br\s*\/?>/i).map((line) => line
    .replace(/&(?!(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);)/gi, '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;'));
  return lines.length > 1 ? `<p>${lines.join('<br>')}</p>` : lines.join('');
}

function formatNtpcOptions([a, b, c, d]: [string, string, string, string]): [string, string, string, string] {
  return [formatNtpcText(a), formatNtpcText(b), formatNtpcText(c), formatNtpcText(d)];
}

export type AdaptedNtpcPaper = {
  dataset: ImportDataset;
  language: 'en' | 'hi' | null;
  imageKeys: string[];
  sourceLabel?: string;
};

export function adaptNtpcPaper(
  input: unknown,
  imageBaseUrl?: string,
): AdaptedNtpcPaper {
  const parsed = sourcePaper.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) =>
      `${issue.path.join('.') || '$'}: ${issue.message}`);
    throw new Error(`Invalid NTPC paper:\n${errors.join('\n')}`);
  }

  const paper = parsed.data;
  const language = paper.test_slug.endsWith('-hi') ? 'hi' : 'en';
  const chapterSubjects = new Map<string, keyof typeof sectionInfo>();
  const sectionCounts: Record<keyof typeof sectionInfo, number> = { A: 0, B: 0, C: 0 };
  const imageKeys: string[] = [];

  for (const [index, question] of paper.questions.entries()) {
    if (question.question_no !== index + 1) {
      throw new Error(`${paper.test_slug}: questions must be ordered Q1–Q100; found Q${question.question_no} at position ${index + 1}.`);
    }
    if (!question[language] || question[language === 'en' ? 'hi' : 'en'] !== null) {
      throw new Error(`${paper.test_slug} Q${question.question_no}: expected only ${language.toUpperCase()} content.`);
    }
    sectionCounts[question.section_code] += 1;
    const existingSubject = chapterSubjects.get(question.chapter_slug);
    if (existingSubject && existingSubject !== question.section_code) {
      throw new Error(`${paper.test_slug}: chapter ${question.chapter_slug} appears in multiple sections.`);
    }
    chapterSubjects.set(question.chapter_slug, question.section_code);
    if (question.image_key) imageKeys.push(question.image_key);
  }

  for (const [code, expected] of [['A', 30], ['B', 30], ['C', 40]] as const) {
    if (sectionCounts[code] !== expected) {
      throw new Error(`${paper.test_slug}: section ${code} has ${sectionCounts[code]} questions; expected ${expected}.`);
    }
  }

  if (Math.abs(paper.marks_wrong - 1 / 3) > 1e-12 || paper.marks_correct !== 1) {
    throw new Error(`${paper.test_slug}: unexpected marking scheme; expected +1 and -1/3.`);
  }

  const chapters = [...chapterSubjects.entries()].map(([slug, code]) => ({
    slug,
    subject_key: sectionInfo[code].subject,
    name_en: titleFromSlug(slug),
    name_hi: titleFromSlug(slug),
  }));
  const sectionRows = (['A', 'B', 'C'] as const).map((code) => {
    const chapterNames = chapters
      .filter((chapter) => chapter.subject_key === sectionInfo[code].subject)
      .map((chapter) => chapter.name_en);
    return {
      code,
      subject_key: sectionInfo[code].subject,
      name_en: sectionInfo[code].en,
      name_hi: sectionInfo[code].hi,
      topics_en: chapterNames.join(', '),
      topics_hi: chapterNames.join(', '),
      count: sectionCounts[code],
    };
  });

  const dataset: ImportDataset = {
    schema_version: 1,
    exam_slug: 'rrb-ntpc',
    chapters,
    test: {
      slug: paper.test_slug,
      set_slug: paper.test_slug.slice('rrb-ntpc-'.length),
      kind: 'pyq_shift',
      title_en: paper.title_en,
      title_hi: paper.title_hi,
      duration_sec: paper.duration_minutes * 60,
      marks_correct: paper.marks_correct,
      marks_wrong: Number(paper.marks_wrong.toFixed(10)),
      language,
      cutoff: paper.ur_cutoff_benchmark,
      youtube_url: paper.yt_full_solution_url,
      sections: sectionRows,
    },
    questions: paper.questions.map((question) => {
      const shortLink = question.yt_short_url;
      const doubtLink = question.fb_doubt_url;
      const en = question.en;
      const hi = question.hi;
      return {
        external_id: question.external_id,
        section: question.section_code,
        chapter_slug: question.chapter_slug,
        text: {
          en: en ? formatNtpcText(en.question) : null,
          hi: hi ? formatNtpcText(hi.question) : null,
        },
        options: {
          en: en ? formatNtpcOptions(en.options) : null,
          hi: hi ? formatNtpcOptions(hi.options) : null,
        },
        correct_index: question.correct_index,
        difficulty: question.difficulty,
        part_d_variant: question.part_d_variant,
        explanation: {
          en: en ? formatNtpcText(en.explanation) : null,
          hi: hi ? formatNtpcText(hi.explanation) : null,
        },
        image_url: publicImageUrl(question.image_key, imageBaseUrl),
        source: {
          exam: question.source_exam,
          date: question.exam_date,
          shift: question.shift_label,
        },
        links: shortLink || doubtLink
          ? {
            ...(shortLink ? { short: shortLink } : {}),
            ...(doubtLink ? { doubt: doubtLink } : {}),
          }
          : null,
      };
    }),
  };

  return { dataset, language, imageKeys, sourceLabel: sourceLabels[paper.exam_slug] };
}
