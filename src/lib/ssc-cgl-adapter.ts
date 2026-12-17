import { z } from 'zod';
import { sanitizeRichText } from '@/lib/sanitize';
import { SSC_CGL_CHAPTER_BY_SLUG } from '@/lib/ssc-cgl-chapters';
import type { OptionIndex, QuestionLinks, SubjectKey } from '@/types/domain';

export const SSC_CGL_SOURCE_EXAM_SLUG = 'ssc-cgl-tier-1-2025';
export const SSC_CGL_DB_EXAM_SLUG = 'ssc-cgl';
export const SSC_CGL_SOURCE_LABEL = 'SSC CGL Tier 1 2025';

export const SSC_CGL_SECTION_INFO = {
  A: { subjectKey: 'reasoning', nameEn: 'General Intelligence & Reasoning', nameHi: 'सामान्य बुद्धिमत्ता एवं तर्कशक्ति' },
  B: { subjectKey: 'gk', nameEn: 'General Awareness', nameHi: 'सामान्य जागरूकता' },
  C: { subjectKey: 'maths', nameEn: 'Quantitative Aptitude', nameHi: 'मात्रात्मक योग्यता' },
  D: { subjectKey: 'english', nameEn: 'English Comprehension', nameHi: 'अंग्रेज़ी भाषा बोध' },
} as const satisfies Record<string, { subjectKey: SubjectKey; nameEn: string; nameHi: string }>;

export type SscCglSectionCode = keyof typeof SSC_CGL_SECTION_INFO;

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
  /^images\/ssc-cgl-\d{4}-\d{2}-\d{2}-shift-[1-3]\/q\d{3}\.png$/,
  'Expected an SSC CGL bundled image key.',
);
const webUrl = z.url({ protocol: /^https?$/ });

const sourceQuestion = z.object({
  external_id: z.string().min(1),
  question_no: z.int().min(1).max(100),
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
  yt_short_url: webUrl.nullable(),
  fb_doubt_url: webUrl.nullable(),
});

const sourcePaper = z.object({
  exam_slug: z.literal(SSC_CGL_SOURCE_EXAM_SLUG),
  test_slug: z.string().regex(/^ssc-cgl-\d{4}-\d{2}-\d{2}-shift-[1-3]-(?:en|hi)$/),
  test_type: z.literal('full_pyq'),
  title_en: z.string().trim().min(1),
  title_hi: z.string().trim().min(1),
  total_questions: z.int().min(1).max(100),
  duration_minutes: z.int().positive(),
  marks_correct: z.literal(2),
  marks_wrong: z.literal(0.5),
  exam_shift_date: z.iso.date(),
  exam_shift_label: z.string().trim().min(1),
  ur_cutoff_benchmark: z.record(z.string(), z.number().nonnegative()).nullable(),
  yt_full_solution_url: webUrl.nullable(),
  questions: z.array(sourceQuestion).min(1).max(100),
}).superRefine((paper, ctx) => {
  const issue = (path: (string | number)[], message: string) => {
    ctx.addIssue({ code: 'custom', path, message });
  };
  if (paper.questions.length !== paper.total_questions) {
    issue(['total_questions'], `Expected ${paper.total_questions} questions, found ${paper.questions.length}.`);
  }
  const language = paper.test_slug.endsWith('-hi') ? 'hi' : 'en';
  if (!paper.test_slug.startsWith(`ssc-cgl-${paper.exam_shift_date}-shift-`)) {
    issue(['test_slug'], 'The paper slug must match its exam shift date.');
  }
  if (!paper.test_slug.endsWith(`-${language}`)) {
    issue(['test_slug'], 'The paper slug language suffix does not match its content language.');
  }
  const seenQuestionNos = new Set<number>();
  const seenExternalIds = new Set<string>();
  for (const [index, question] of paper.questions.entries()) {
    const path = ['questions', index];
    const expectedId = `${paper.test_slug}-q${String(question.question_no).padStart(3, '0')}`;
    if (question.external_id !== expectedId) {
      issue([...path, 'external_id'], `Expected ${expectedId}.`);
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
    if (!question[language] || question[language === 'en' ? 'hi' : 'en'] !== null) {
      issue([...path, language], `Expected only ${language.toUpperCase()} content.`);
    }
    if (question.section_code === 'D') {
      if (question.part_d_variant !== 'english') {
        issue([...path, 'part_d_variant'], 'Section D must be the English comprehension section.');
      }
    } else if (question.part_d_variant !== null) {
      issue([...path, 'part_d_variant'], 'Only section D carries a source part D variant.');
    }
    if (!SSC_CGL_CHAPTER_BY_SLUG.has(question.chapter_slug)) {
      issue([...path, 'chapter_slug'], `Unknown SSC CGL chapter ${question.chapter_slug}.`);
    }
  }
});

export type AdaptedSscCglQuestion = {
  questionNo: number;
  externalId: string;
  sectionCode: SscCglSectionCode;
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

export type AdaptedSscCglPaper = {
  testSlug: string;
  setSlug: string;
  language: 'en' | 'hi';
  titleEn: string;
  titleHi: string;
  durationSec: number;
  totalQuestions: number;
  totalMarks: number;
  marksCorrect: number;
  marksWrong: number;
  shiftDate: string;
  shiftLabel: string;
  sourceLabel: string;
  questions: AdaptedSscCglQuestion[];
  imageKeys: string[];
};

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTHS_HI = [
  'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
] as const;
const DIFFICULTY = { easy: 1, medium: 2, hard: 3 } as const;

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/** Source text is plain text with explicit newlines and literal <, > and & characters. */
function formatRichText(value: string): string {
  const lines = value.split(/\r?\n/);
  const escaped = lines.map(escapeHtml);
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

export function formatSscCglDate(isoDate: string, lang: 'en' | 'hi'): string {
  const [year, month, day] = isoDate.split('-');
  const monthIndex = Number(month) - 1;
  const months = lang === 'hi' ? MONTHS_HI : MONTHS_EN;
  const monthName = months[monthIndex];
  if (!year || !day || !monthName) throw new Error(`Invalid ISO date: ${isoDate}`);
  return `${Number(day)} ${monthName} ${year}`;
}

function buildTitles(shiftDate: string, shiftNumber: string, language: 'en' | 'hi'): { titleEn: string; titleHi: string } {
  const dateEn = formatSscCglDate(shiftDate, 'en');
  const dateHi = formatSscCglDate(shiftDate, 'hi');
  const labelEn = language === 'en' ? 'English' : 'Hindi';
  const labelHi = language === 'en' ? 'अंग्रेज़ी' : 'हिंदी';
  return {
    titleEn: `SSC CGL Tier 1 (${dateEn}, Shift ${shiftNumber}) - ${labelEn}`,
    titleHi: `एसएससी सीजीएल टियर 1 (${dateHi}, शिफ्ट ${shiftNumber}) - ${labelHi}`,
  };
}

export function adaptSscCglPaper(
  input: unknown,
  imageBaseUrl?: string,
): AdaptedSscCglPaper {
  const parsed = sourcePaper.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) =>
      `${issue.path.join('.') || '$'}: ${issue.message}`);
    throw new Error(`Invalid SSC CGL paper:\n${errors.join('\n')}`);
  }

  const paper = parsed.data;
  const language = paper.test_slug.endsWith('-hi') ? 'hi' : 'en';
  const shiftMatch = /-shift-([1-3])-(?:en|hi)$/.exec(paper.test_slug);
  if (!shiftMatch?.[1]) throw new Error(`${paper.test_slug}: missing shift number.`);
  const titles = buildTitles(paper.exam_shift_date, shiftMatch[1], language);
  const imageKeys: string[] = [];

  const questions = paper.questions.map((question, index): AdaptedSscCglQuestion => {
    const localized = question[language];
    if (!localized) {
      throw new Error(`${paper.test_slug} position ${index + 1}: missing ${language.toUpperCase()} content.`);
    }
    const text = formatRichText(localized.question);
    const explanation = formatRichText(localized.explanation);
    if (!text || !explanation) {
      throw new Error(`${paper.test_slug} Q${question.question_no}: content is empty after sanitization.`);
    }
    if (question.image_key) imageKeys.push(question.image_key);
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
      imageKey: question.image_key,
      imageUrl: publicImageUrl(question.image_key, imageBaseUrl),
      sourceExam: question.source_exam,
      sourceDate: question.exam_date,
      sourceShift: question.shift_label,
      links: shortLink || doubtLink
        ? {
          ...(shortLink ? { short: shortLink } : {}),
          ...(doubtLink ? { doubt: doubtLink } : {}),
        }
        : null,
      // The source marks Section D as part_d_variant=english, but in this app
      // Part D variants are a language filter. Section D here is the English
      // comprehension section, so questions must keep partDVariant null.
      partDVariant: null,
    };
  });

  return {
    testSlug: paper.test_slug,
    setSlug: paper.test_slug.slice(`${SSC_CGL_DB_EXAM_SLUG}-`.length),
    language,
    titleEn: titles.titleEn,
    titleHi: titles.titleHi,
    durationSec: paper.duration_minutes * 60,
    totalQuestions: questions.length,
    totalMarks: questions.length * paper.marks_correct,
    marksCorrect: paper.marks_correct,
    marksWrong: paper.marks_wrong,
    shiftDate: paper.exam_shift_date,
    shiftLabel: paper.exam_shift_label,
    sourceLabel: SSC_CGL_SOURCE_LABEL,
    questions,
    imageKeys,
  };
}

export type SscCglCollectionSummary = {
  paperCount: number;
  shiftCount: number;
  questionRows: number;
  questionPairs: number;
  imageKeys: string[];
  incompleteShifts: { baseSlug: string; questionCount: number }[];
};

export function validateSscCglCollection(
  papers: readonly AdaptedSscCglPaper[],
): SscCglCollectionSummary {
  if (papers.length === 0) throw new Error('No SSC CGL papers supplied.');
  const slugs = new Set<string>();
  const externalIds = new Set<string>();
  const imageKeys = new Set<string>();
  const pairs = new Map<string, { en?: AdaptedSscCglPaper; hi?: AdaptedSscCglPaper }>();
  let questionRows = 0;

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
      if (!SSC_CGL_CHAPTER_BY_SLUG.has(question.chapterSlug)) {
        throw new Error(`${paper.testSlug} Q${question.questionNo}: unknown chapter ${question.chapterSlug}.`);
      }
      if (question.imageKey) imageKeys.add(question.imageKey);
    }
    questionRows += paper.questions.length;
    const baseSlug = paper.testSlug.replace(/-(?:en|hi)$/, '');
    const pair = pairs.get(baseSlug) ?? {};
    pair[paper.language] = paper;
    pairs.set(baseSlug, pair);
  }

  const incompleteShifts: SscCglCollectionSummary['incompleteShifts'] = [];
  for (const [baseSlug, pair] of pairs) {
    const { en, hi } = pair;
    if (!en || !hi) {
      throw new Error(`${baseSlug}: missing ${en ? 'Hindi' : 'English'} paper.`);
    }
    if (en.questions.length !== hi.questions.length) {
      throw new Error(`${baseSlug}: English has ${en.questions.length} questions and Hindi has ${hi.questions.length}.`);
    }
    if (en.durationSec !== hi.durationSec || en.marksCorrect !== hi.marksCorrect
      || en.marksWrong !== hi.marksWrong || en.shiftDate !== hi.shiftDate) {
      throw new Error(`${baseSlug}: English and Hindi paper metadata differ.`);
    }
    for (let index = 0; index < en.questions.length; index += 1) {
      const enQuestion = en.questions[index];
      const hiQuestion = hi.questions[index];
      if (!enQuestion || !hiQuestion) {
        throw new Error(`${baseSlug} position ${index + 1}: missing question row.`);
      }
      const label = `${baseSlug} position ${index + 1}`;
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
      const enSuffix = enQuestion.externalId.slice(enQuestion.externalId.lastIndexOf('-q'));
      const hiSuffix = hiQuestion.externalId.slice(hiQuestion.externalId.lastIndexOf('-q'));
      if (enSuffix !== hiSuffix) {
        throw new Error(`${label}: external ID suffixes differ.`);
      }
    }
    if (en.questions.length !== 100) {
      incompleteShifts.push({ baseSlug, questionCount: en.questions.length });
    }
  }

  return {
    paperCount: papers.length,
    shiftCount: pairs.size,
    questionRows,
    questionPairs: questionRows / 2,
    imageKeys: [...imageKeys].sort(),
    incompleteShifts,
  };
}
