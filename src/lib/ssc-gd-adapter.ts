import { z } from 'zod';
import { sanitizeRichText } from '@/lib/sanitize';
import { SSC_GD_CHAPTER_BY_SLUG } from '@/lib/ssc-gd-chapters';
import type { OptionIndex, QuestionLinks, SubjectKey } from '@/types/domain';

export const SSC_GD_SOURCE_EXAM_SLUG = 'ssc-gd-2026';
export const SSC_GD_DB_EXAM_SLUG = 'ssc-gd';
export const SSC_GD_SOURCE_LABEL = 'SSC GD Constable 2026';

export const SSC_GD_SECTION_INFO = {
  A: {
    subjectKey: 'reasoning',
    nameEn: 'General Intelligence & Reasoning',
    nameHi: 'सामान्य बुद्धिमत्ता और तर्कशक्ति',
  },
  B: {
    subjectKey: 'gk',
    nameEn: 'General Knowledge & General Awareness',
    nameHi: 'सामान्य ज्ञान और सामान्य जागरूकता',
  },
  C: {
    subjectKey: 'maths',
    nameEn: 'Elementary Mathematics',
    nameHi: 'प्रारंभिक गणित',
  },
  D: {
    subjectKey: 'english',
    nameEn: 'English / Hindi',
    nameHi: 'अंग्रेज़ी / हिंदी',
  },
} as const satisfies Record<string, { subjectKey: SubjectKey; nameEn: string; nameHi: string }>;

export type SscGdSectionCode = keyof typeof SSC_GD_SECTION_INFO;
export type SscGdPartDVariant = 'english' | 'hindi';

const sourceLocalized = z.object({
  question: z.string().trim().min(1),
  options: z.tuple([
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
    z.string().trim().min(1),
  ]),
  explanation: z.string().trim().min(1),
});

const imageKeySchema = z.string().regex(
  /^ssc-gd-2026-\d{2}-\d{2}-shift-[1-3]\/ssc-gd-2026-\d{2}-\d{2}-shift-[1-3]-q\d{3}\.webp$/,
  'Expected an SSC GD 2026 WebP image key (<shift_slug>/<shift_slug>-qNNN.webp).',
);
const webUrl = z.url({ protocol: /^https?$/ });

const sourceQuestion = z.object({
  external_id: z.string().min(1),
  question_no: z.int().min(1).max(80),
  section_code: z.enum(['A', 'B', 'C', 'D']),
  chapter_slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  source_exam: z.string().trim().min(1),
  exam_date: z.iso.date(),
  shift_label: z.string().trim().min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']).nullable(),
  part_d_variant: z.enum(['hindi', 'english']).nullable(),
  en: sourceLocalized.nullable(),
  hi: sourceLocalized.nullable(),
  correct_index: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  image_key: imageKeySchema.nullable(),
  yt_timestamp_sec: z.int().nonnegative().nullable(),
  yt_short_url: webUrl.nullable(),
  fb_doubt_url: webUrl.nullable(),
});

const sourcePaper = z.object({
  exam_slug: z.literal(SSC_GD_SOURCE_EXAM_SLUG),
  test_slug: z.string().regex(/^ssc-gd-2026-\d{2}-\d{2}-shift-[1-3]$/),
  test_type: z.literal('full_pyq'),
  title_en: z.string().trim().min(1),
  title_hi: z.string().trim().min(1),
  total_questions: z.union([z.literal(60), z.literal(80)]),
  duration_minutes: z.union([z.literal(45), z.literal(60)]),
  marks_correct: z.literal(2),
  marks_wrong: z.literal(0.25),
  exam_shift_date: z.iso.date(),
  exam_shift_label: z.string().trim().min(1),
  ur_cutoff_benchmark: z.record(z.string(), z.number().nonnegative()).nullable(),
  yt_full_solution_url: webUrl.nullable(),
  fb_score_thread_url: webUrl.nullable(),
  tg_pdf_url: webUrl.nullable(),
  questions: z.array(sourceQuestion).min(60).max(80),
}).superRefine((paper, ctx) => {
  const issue = (path: (string | number)[], message: string) => {
    ctx.addIssue({ code: 'custom', path, message });
  };
  if (paper.questions.length !== paper.total_questions) {
    issue(['total_questions'], `Expected ${paper.total_questions} questions, found ${paper.questions.length}.`);
  }
  const expectedDuration = paper.total_questions === 80 ? 60 : 45;
  if (paper.duration_minutes !== expectedDuration) {
    issue(['duration_minutes'], `Expected ${expectedDuration} minutes for a ${paper.total_questions}-question paper.`);
  }
  if (!paper.test_slug.startsWith(`ssc-gd-${paper.exam_shift_date}-shift-`)) {
    issue(['test_slug'], 'The paper slug must match its exam shift date.');
  }

  let detectedLanguage: 'en' | 'hi' | null = null;
  let partDVariant: SscGdPartDVariant | null = null;
  const seenQuestionNos = new Set<number>();
  const seenExternalIds = new Set<string>();
  const sectionCounts: Record<SscGdSectionCode, number> = { A: 0, B: 0, C: 0, D: 0 };

  for (const [index, question] of paper.questions.entries()) {
    const path = ['questions', index];
    const hasEn = question.en !== null;
    const hasHi = question.hi !== null;
    if (hasEn === hasHi) {
      issue(path, 'Each question must supply exactly one language payload (en or hi).');
      continue;
    }
    const qLang: 'en' | 'hi' = hasEn ? 'en' : 'hi';
    if (!detectedLanguage) detectedLanguage = qLang;
    else if (detectedLanguage !== qLang) {
      issue(path, `Mixed languages in paper: expected ${detectedLanguage.toUpperCase()}, found ${qLang.toUpperCase()}.`);
    }

    const expectedNo = index + 1;
    if (question.question_no !== expectedNo) {
      issue([...path, 'question_no'], `Expected sequential Q${expectedNo}, found Q${question.question_no}.`);
    }
    const expectedId = `${paper.test_slug}-${qLang}-q${String(question.question_no).padStart(3, '0')}`;
    if (question.external_id !== expectedId) {
      issue([...path, 'external_id'], `Expected ${expectedId}, found ${question.external_id}.`);
    }
    if (seenQuestionNos.has(question.question_no)) {
      issue([...path, 'question_no'], `Duplicate question number ${question.question_no}.`);
    }
    if (seenExternalIds.has(question.external_id)) {
      issue([...path, 'external_id'], `Duplicate external ID ${question.external_id}.`);
    }
    seenQuestionNos.add(question.question_no);
    seenExternalIds.add(question.external_id);

    if (question.exam_date !== paper.exam_shift_date) {
      issue([...path, 'exam_date'], 'Question date must match the paper date.');
    }
    if (question.shift_label !== paper.exam_shift_label) {
      issue([...path, 'shift_label'], 'Question shift label must match the paper shift label.');
    }

    sectionCounts[question.section_code] += 1;
    if (question.section_code === 'D') {
      if (!question.part_d_variant) {
        issue([...path, 'part_d_variant'], 'Section D questions must declare part_d_variant.');
      } else if (!partDVariant) {
        partDVariant = question.part_d_variant;
      } else if (partDVariant !== question.part_d_variant) {
        issue([...path, 'part_d_variant'], `Mixed Part D variants in paper: ${partDVariant} and ${question.part_d_variant}.`);
      }
    } else if (question.part_d_variant !== null) {
      issue([...path, 'part_d_variant'], 'Only section D carries a source part_d_variant.');
    }

    const chapter = SSC_GD_CHAPTER_BY_SLUG.get(question.chapter_slug);
    if (!chapter) {
      issue([...path, 'chapter_slug'], `Unknown SSC GD chapter ${question.chapter_slug}.`);
    } else {
      const expectedSubject = question.section_code === 'D'
        ? question.part_d_variant
        : SSC_GD_SECTION_INFO[question.section_code].subjectKey;
      if (expectedSubject && chapter.subjectKey !== expectedSubject) {
        issue(
          [...path, 'chapter_slug'],
          `Chapter ${question.chapter_slug} belongs to ${chapter.subjectKey}, expected ${expectedSubject}.`,
        );
      }
    }
  }

  for (const code of ['A', 'B', 'C'] as const) {
    if (sectionCounts[code] !== 20) {
      issue(['questions'], `Section ${code} must have 20 questions, found ${sectionCounts[code]}.`);
    }
  }
  const expectedD = paper.total_questions === 80 ? 20 : 0;
  if (sectionCounts.D !== expectedD) {
    issue(['questions'], `Section D must have ${expectedD} questions for a ${paper.total_questions}-question paper, found ${sectionCounts.D}.`);
  }
});

export type AdaptedSscGdQuestion = {
  questionNo: number;
  externalId: string;
  sectionCode: SscGdSectionCode;
  chapterSlug: string;
  textEn: string | null;
  textHi: string | null;
  optionsEn: [string, string, string, string] | null;
  optionsHi: [string, string, string, string] | null;
  explanationEn: string | null;
  explanationHi: string | null;
  correctIndex: OptionIndex;
  difficulty: 1 | 2 | 3 | null;
  imageKey: string | null;
  imageUrl: string | null;
  sourceExam: string;
  sourceDate: string;
  sourceShift: string;
  links: QuestionLinks | null;
  partDVariant: null;
};

export type AdaptedSscGdPaper = {
  examSlug: typeof SSC_GD_DB_EXAM_SLUG;
  testSlug: string;
  setSlug: string;
  baseSlug: string;
  language: 'en' | 'hi';
  titleEn: string;
  titleHi: string;
  durationSec: number;
  totalQuestions: 60 | 80;
  totalMarks: number;
  marksCorrect: number;
  marksWrong: number;
  shiftDate: string;
  shiftLabel: string;
  sourceLabel: string;
  sourcePartDVariant: SscGdPartDVariant | null;
  questions: AdaptedSscGdQuestion[];
  imageKeys: string[];
};

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTHS_HI = [
  'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
] as const;
const DIFFICULTY = { easy: 1, medium: 2, hard: 3 } as const;

function escapeHtmlPreservingEntities(value: string): string {
  return value
    .replace(/&(?!(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);)/gi, '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** Source text is plain text with explicit newlines and literal <, > and & characters. */
function formatRichText(value: string): string {
  const lines = value.split(/\r?\n/);
  const escaped = lines.map(escapeHtmlPreservingEntities);
  const html = escaped.length > 1
    ? `<p>${escaped.join('<br />')}</p>`
    : (escaped[0] ?? '');
  return sanitizeRichText(html).trim();
}

function formatOptions(
  options: readonly [string, string, string, string] | null,
): [string, string, string, string] | null {
  if (!options) return null;
  const formatted = options.map(formatRichText);
  if (formatted.length !== 4 || formatted.some((option) => option.length === 0)) {
    throw new Error('A localized option became empty after sanitization.');
  }
  return [formatted[0] ?? '', formatted[1] ?? '', formatted[2] ?? '', formatted[3] ?? ''];
}

function publicImageUrl(imageKey: string | null, baseUrl: string | undefined): string | null {
  if (!imageKey) return null;
  if (!baseUrl) return `/${imageKey}`;
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return new URL(imageKey, normalizedBase).toString();
}

export function formatSscGdDate(isoDate: string, lang: 'en' | 'hi'): string {
  const [year, month, day] = isoDate.split('-');
  const monthIndex = Number(month) - 1;
  const months = lang === 'hi' ? MONTHS_HI : MONTHS_EN;
  const monthName = months[monthIndex];
  if (!year || !day || !monthName) throw new Error(`Invalid ISO date: ${isoDate}`);
  return `${Number(day)} ${monthName} ${year}`;
}

export function adaptSscGdPaper(
  input: unknown,
  imageBaseUrl?: string,
): AdaptedSscGdPaper {
  const parsed = sourcePaper.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) =>
      `${issue.path.join('.') || '$'}: ${issue.message}`);
    throw new Error(`Invalid SSC GD paper:\n${errors.join('\n')}`);
  }

  const paper = parsed.data;
  const language: 'en' | 'hi' = paper.questions[0]?.en ? 'en' : 'hi';
  // Source test_slug omits the language suffix, which would collide on mock_tests.slug.
  const testSlug = `${paper.test_slug}-${language}`;
  const setSlug = testSlug.slice(`${SSC_GD_DB_EXAM_SLUG}-`.length);
  const sourcePartDVariant = paper.questions.find((question) => question.section_code === 'D')?.part_d_variant ?? null;
  const imageKeys: string[] = [];

  const questions = paper.questions.map((question, index): AdaptedSscGdQuestion => {
    const localized = question[language];
    if (!localized) {
      throw new Error(`${testSlug} position ${index + 1}: missing ${language.toUpperCase()} content.`);
    }
    const text = formatRichText(localized.question);
    const explanation = formatRichText(localized.explanation);
    if (!text || !explanation) {
      throw new Error(`${testSlug} Q${question.question_no}: content is empty after sanitization.`);
    }
    const imageKey = question.image_key ? `images/${question.image_key}` : null;
    if (imageKey) imageKeys.push(imageKey);
    const shortLink = question.yt_short_url;
    const doubtLink = question.fb_doubt_url;

    return {
      questionNo: question.question_no,
      externalId: question.external_id,
      sectionCode: question.section_code,
      chapterSlug: question.chapter_slug,
      textEn: language === 'en' ? text : null,
      textHi: language === 'hi' ? text : null,
      optionsEn: language === 'en' ? formatOptions(localized.options) : null,
      optionsHi: language === 'hi' ? formatOptions(localized.options) : null,
      explanationEn: language === 'en' ? explanation : null,
      explanationHi: language === 'hi' ? explanation : null,
      correctIndex: question.correct_index,
      difficulty: question.difficulty ? DIFFICULTY[question.difficulty] : null,
      imageKey,
      imageUrl: publicImageUrl(imageKey, imageBaseUrl),
      sourceExam: question.source_exam,
      sourceDate: question.exam_date,
      sourceShift: question.shift_label,
      links: shortLink || doubtLink
        ? {
          ...(shortLink ? { short: shortLink } : {}),
          ...(doubtLink ? { doubt: doubtLink } : {}),
        }
        : null,
      // Each source paper contains at most one Part D variant (EN 80Q has English,
      // HI 80Q has Hindi, 60Q papers have none). Storing null prevents the app's
      // dual-variant Part D toggle from dropping all 20 Section D questions.
      partDVariant: null,
    };
  });

  return {
    examSlug: SSC_GD_DB_EXAM_SLUG,
    testSlug,
    setSlug,
    baseSlug: paper.test_slug,
    language,
    titleEn: paper.title_en,
    titleHi: paper.title_hi,
    durationSec: paper.duration_minutes * 60,
    totalQuestions: paper.total_questions,
    totalMarks: questions.length * paper.marks_correct,
    marksCorrect: paper.marks_correct,
    marksWrong: paper.marks_wrong,
    shiftDate: paper.exam_shift_date,
    shiftLabel: paper.exam_shift_label,
    sourceLabel: SSC_GD_SOURCE_LABEL,
    sourcePartDVariant,
    questions,
    imageKeys,
  };
}

export type SscGdCollectionSummary = {
  paperCount: number;
  shiftCount: number;
  questionRows: number;
  englishQuestions: number;
  hindiQuestions: number;
  imageKeys: string[];
  pairShapes: { both80: number; en80hi60: number; en60hi80: number; both60: number };
  shortPapers: { testSlug: string; questionCount: number }[];
};

export function validateSscGdCollection(
  papers: readonly AdaptedSscGdPaper[],
): SscGdCollectionSummary {
  if (papers.length === 0) throw new Error('No SSC GD papers supplied.');
  const slugs = new Set<string>();
  const externalIds = new Set<string>();
  const imageKeys = new Set<string>();
  const pairs = new Map<string, { en?: AdaptedSscGdPaper; hi?: AdaptedSscGdPaper }>();
  let questionRows = 0;
  let englishQuestions = 0;
  let hindiQuestions = 0;

  for (const paper of papers) {
    if (slugs.has(paper.testSlug)) throw new Error(`Duplicate test slug: ${paper.testSlug}`);
    slugs.add(paper.testSlug);
    if (!paper.testSlug.endsWith(`-${paper.language}`)) {
      throw new Error(`${paper.testSlug}: language suffix does not match ${paper.language}.`);
    }
    if (paper.questions.length !== paper.totalQuestions) {
      throw new Error(`${paper.testSlug}: totalQuestions does not match its question list.`);
    }
    for (const question of paper.questions) {
      if (externalIds.has(question.externalId)) {
        throw new Error(`Duplicate external question ID: ${question.externalId}`);
      }
      externalIds.add(question.externalId);
      if (!SSC_GD_CHAPTER_BY_SLUG.has(question.chapterSlug)) {
        throw new Error(`${paper.testSlug} Q${question.questionNo}: unknown chapter ${question.chapterSlug}.`);
      }
      if (question.partDVariant !== null) {
        throw new Error(`${paper.testSlug} Q${question.questionNo}: partDVariant must remain null.`);
      }
      if (question.imageKey) imageKeys.add(question.imageKey);
    }
    questionRows += paper.questions.length;
    if (paper.language === 'en') englishQuestions += paper.questions.length;
    else hindiQuestions += paper.questions.length;

    const pair = pairs.get(paper.baseSlug) ?? {};
    pair[paper.language] = paper;
    pairs.set(paper.baseSlug, pair);
  }

  const pairShapes = { both80: 0, en80hi60: 0, en60hi80: 0, both60: 0 };
  const shortPapers: SscGdCollectionSummary['shortPapers'] = [];

  for (const [baseSlug, pair] of pairs) {
    const { en, hi } = pair;
    if (!en || !hi) {
      throw new Error(`${baseSlug}: missing ${en ? 'Hindi' : 'English'} paper.`);
    }
    if (en.marksCorrect !== hi.marksCorrect || en.marksWrong !== hi.marksWrong || en.shiftDate !== hi.shiftDate) {
      throw new Error(`${baseSlug}: English and Hindi paper metadata differ.`);
    }
    if (en.totalQuestions === 80 && hi.totalQuestions === 80) pairShapes.both80 += 1;
    else if (en.totalQuestions === 80 && hi.totalQuestions === 60) pairShapes.en80hi60 += 1;
    else if (en.totalQuestions === 60 && hi.totalQuestions === 80) pairShapes.en60hi80 += 1;
    else pairShapes.both60 += 1;

    if (en.totalQuestions === 60) shortPapers.push({ testSlug: en.testSlug, questionCount: en.totalQuestions });
    if (hi.totalQuestions === 60) shortPapers.push({ testSlug: hi.testSlug, questionCount: hi.totalQuestions });

    // Q1–Q60 (Sections A, B, C) must stay strictly aligned across every EN/HI pair.
    for (let index = 0; index < 60; index += 1) {
      const enQuestion = en.questions[index];
      const hiQuestion = hi.questions[index];
      if (!enQuestion || !hiQuestion) {
        throw new Error(`${baseSlug} position ${index + 1}: missing core question row.`);
      }
      const label = `${baseSlug} Q${index + 1}`;
      if (enQuestion.questionNo !== hiQuestion.questionNo) {
        throw new Error(`${label}: question numbers differ (${enQuestion.questionNo} / ${hiQuestion.questionNo}).`);
      }
      if (enQuestion.correctIndex !== hiQuestion.correctIndex) {
        throw new Error(`${label}: correct answer indices differ.`);
      }
      if (enQuestion.sectionCode !== hiQuestion.sectionCode) {
        throw new Error(`${label}: section codes differ.`);
      }
      if (enQuestion.chapterSlug !== hiQuestion.chapterSlug) {
        throw new Error(`${label}: chapter slugs differ.`);
      }
      if ((enQuestion.imageKey ?? null) !== (hiQuestion.imageKey ?? null)) {
        throw new Error(`${label}: image keys differ.`);
      }
      if (enQuestion.difficulty !== hiQuestion.difficulty) {
        throw new Error(`${label}: difficulties differ.`);
      }
      const enSuffix = enQuestion.externalId.slice(enQuestion.externalId.lastIndexOf('-q'));
      const hiSuffix = hiQuestion.externalId.slice(hiQuestion.externalId.lastIndexOf('-q'));
      if (enSuffix !== hiSuffix) {
        throw new Error(`${label}: external ID suffixes differ.`);
      }
    }
  }

  return {
    paperCount: papers.length,
    shiftCount: pairs.size,
    questionRows,
    englishQuestions,
    hindiQuestions,
    imageKeys: [...imageKeys].sort(),
    pairShapes,
    shortPapers: shortPapers.sort((a, b) => a.testSlug.localeCompare(b.testSlug)),
  };
}
