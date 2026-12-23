import { z } from 'zod';
import { sanitizeRichText } from '@/lib/sanitize';

export const datasetSlug = z.string().max(250).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const label = z.string().trim().min(1);
const subject = z.enum(['reasoning', 'gk', 'maths', 'english', 'hindi', 'science']);
const code = z.enum(['A', 'B', 'C', 'D']);
const variant = z.enum(['hindi', 'english']);
const webUrl = z.url({ protocol: /^https?$/ });
const whole = z.int().min(1).max(32767);
const marks = z.number().min(0).max(99.99).refine(
  (value) => value === Number(value.toFixed(10)),
  'Marks may have at most ten decimal places.',
);
const richText = z.string().transform(sanitizeRichText);
const requiredRichText = richText.refine(
  (value) => value.replace(/<[^>]*>|&nbsp;|&#160;/g, '').trim().length > 0,
  'Text is required after sanitization.',
);
const options = z.tuple([requiredRichText, requiredRichText, requiredRichText, requiredRichText]);
const optionalTranslation = z.strictObject({ en: richText.nullish(), hi: richText.nullish() });
const bundledNtpcImage = z.string().regex(/^\/images\/rrb-ntpc-graduate-\d{4}-\d{2}-\d{2}-shift-[1-3]-(?:en|hi)\/q\d{3}\.png$/);
const bundledGroupDImage = z.string().regex(/^\/images\/rrb-group-d-v16\/rrb-group-d-(?:2018|2019|2024|2025)-\d{4}-\d{2}-\d{2}-shift-[1-3]-(?:en|hi)\/rrb-group-d-(?:2018|2019|2024|2025)-\d{4}-\d{2}-\d{2}-shift-[1-3]-(?:en|hi)-q\d{3}\.webp$/);
const chapterLink = z.strictObject({
  yt_t: z.int().nonnegative().optional(),
  drill_url: z.string().regex(/^\/(?!\/)[^\\\s]*$/, 'Use a same-origin path.').optional(),
});

const section = z.strictObject({
  code,
  subject_key: subject,
  name_en: label,
  name_hi: label,
  topics_en: z.string(),
  topics_hi: z.string(),
  count: whole,
  variants: z.array(variant).min(1).max(2).refine(
    (values) => new Set(values).size === values.length,
    'Section variants must be unique.',
  ).optional(),
});

export const datasetQuestion = z.strictObject({
  external_id: label,
  section: code,
  chapter_slug: datasetSlug,
  text: z.strictObject({ en: requiredRichText.nullish(), hi: requiredRichText.nullish() }),
  options: z.strictObject({ en: options.nullish(), hi: options.nullish() }),
  correct_index: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  explanation: optionalTranslation.nullish(),
  passage: optionalTranslation.nullish(),
  image_url: z.union([z.url({ protocol: /^https$/ }), bundledNtpcImage, bundledGroupDImage]).nullish(),
  difficulty: z.int().min(-32768).max(32767).nullish(),
  part_d_variant: variant.nullish(),
  links: z.strictObject({ short: webUrl.nullish(), doubt: webUrl.nullish() }).nullish(),
  source: z.strictObject({ exam: label, date: z.iso.date(), shift: label }).nullable(),
});

const dataset = z.strictObject({
  schema_version: z.literal(1),
  exam_slug: datasetSlug,
  chapters: z.array(z.strictObject({
    slug: datasetSlug,
    subject_key: subject,
    name_en: label,
    name_hi: label,
  })).min(1),
  test: z.strictObject({
    slug: datasetSlug,
    set_slug: datasetSlug,
    kind: z.enum(['full', 'subject', 'pyq_shift', 'pyq_subject', 'pyq_chapter']),
    title_en: label,
    title_hi: label,
    duration_sec: z.int().min(1).max(2147483647),
    language: z.enum(['en', 'hi']).nullish(),
    marks_correct: marks.refine((value) => value > 0, 'Correct marks must be positive.'),
    marks_wrong: marks,
    cutoff: z.record(z.string(), z.number().nonnegative()).nullish(),
    youtube_url: webUrl.nullish(),
    chapter_links: z.record(datasetSlug, chapterLink).nullish(),
    sections: z.array(section).min(1).max(4),
  }),
  questions: z.array(datasetQuestion).min(1).max(32767),
});

export type ImportDataset = z.infer<typeof dataset>;

export function r2Host(baseUrl: string | undefined): string | null {
  if (!baseUrl) return null;
  try {
    const url = new URL(baseUrl);
    return url.protocol === 'https:' && !url.username && !url.password ? url.host : null;
  } catch {
    return null;
  }
}

export function validateDataset(input: unknown, r2PublicBaseUrl?: string) {
  const allowedImageHost = r2Host(r2PublicBaseUrl);
  return dataset.superRefine((file, ctx) => {
    const issue = (path: (string | number)[], message: string) => {
      ctx.addIssue({ code: 'custom', path, message });
    };
    const chapterSlugs = new Set<string>();
    for (const [index, chapter] of file.chapters.entries()) {
      if (chapterSlugs.has(chapter.slug)) issue(['chapters', index, 'slug'], 'Duplicate chapter slug.');
      chapterSlugs.add(chapter.slug);
    }

    const sections = new Map<z.infer<typeof code>, z.infer<typeof section>>();
    for (const [index, item] of file.test.sections.entries()) {
      if (sections.has(item.code)) issue(['test', 'sections', index, 'code'], 'Duplicate section code.');
      sections.set(item.code, item);
    }

    const externalIds = new Set<string>();
    const counts = new Map<string, number>();
    for (const [index, item] of file.questions.entries()) {
      const path = ['questions', index];
      if (externalIds.has(item.external_id)) issue([...path, 'external_id'], 'Duplicate external ID.');
      externalIds.add(item.external_id);
      if (!chapterSlugs.has(item.chapter_slug)) issue([...path, 'chapter_slug'], 'Unknown chapter slug.');

      if (item.image_url && URL.canParse(item.image_url)) {
        const image = new URL(item.image_url);
        if (!allowedImageHost || image.host !== allowedImageHost || image.username || image.password) {
          issue([...path, 'image_url'], 'Use an HTTPS image URL on NEXT_PUBLIC_R2_PUBLIC_BASE_URL’s host.');
        }
      }

      const definition = sections.get(item.section);
      if (!definition) {
        issue([...path, 'section'], 'Unknown section code.');
        continue;
      }
      if (definition.variants ? !item.part_d_variant || !definition.variants.includes(item.part_d_variant) : item.part_d_variant) {
        issue([...path, 'part_d_variant'], definition.variants
          ? 'Choose one of the section’s variants.'
          : 'Only sections with variants accept part_d_variant.');
      }

      const countKey = `${item.section}:${item.part_d_variant ?? ''}`;
      counts.set(countKey, (counts.get(countKey) ?? 0) + 1);
      const hindiRequired = definition.subject_key === 'hindi';
      const requiredLanguage = file.test.language ?? (hindiRequired ? 'hi' : 'en');
      if (!item.text[requiredLanguage]) {
        issue([...path, 'text', requiredLanguage], `${requiredLanguage.toUpperCase()} question text is required for this test.`);
      }
      if (!item.options[requiredLanguage]) {
        issue([...path, 'options', requiredLanguage], `Four ${requiredLanguage.toUpperCase()} options are required for this test.`);
      }
      for (const lang of ['en', 'hi'] as const) {
        if (Boolean(item.text[lang]) !== Boolean(item.options[lang])) {
          issue([...path, 'options', lang], `Text and four options must both be supplied for ${lang.toUpperCase()}.`);
        }
      }
    }

    for (const [index, item] of file.test.sections.entries()) {
      for (const choice of item.variants ?? ['']) {
        const actual = counts.get(`${item.code}:${choice}`) ?? 0;
        if (actual !== item.count) {
          const group = choice ? `${item.code} (${choice})` : item.code;
          issue(['test', 'sections', index, 'count'], `Section ${group} needs ${item.count} questions, found ${actual}.`);
        }
      }
    }

    const totalCount = file.test.sections.reduce((sum, item) => sum + item.count, 0);
    if (totalCount * Math.round(file.test.marks_correct * 100) > 999999) {
      issue(['test', 'marks_correct'], 'Total marks exceed the database limit of 9999.99.');
    }
  }).safeParse(input);
}
