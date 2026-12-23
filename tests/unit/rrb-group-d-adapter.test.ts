import { describe, expect, it } from 'vitest';
import {
  adaptRrbGroupDPaper,
  RRB_GROUP_D_DB_EXAM_SLUG,
  RRB_GROUP_D_SECTION_INFO,
  RRB_GROUP_D_SECTION_QUESTION_COUNTS,
} from '@/lib/rrb-group-d-adapter';

const testSlug = 'rrb-group-d-2025-2025-01-12-shift-1-en';
const sourceSections = [
  ['A', 'acids-bases-and-salts'],
  ['B', 'algebra'],
  ['C', 'analogy'],
  ['D', 'ancient-indian-history'],
] as const;

function sourcePaper(language: 'en' | 'hi' = 'en') {
  const slug = testSlug.replace(/-en$/, `-${language}`);
  return {
    exam_slug: 'rrb-group-d-2025',
    test_slug: slug,
    test_type: 'full_pyq',
    title_en: 'RRB Group D 2025 Shift 1',
    title_hi: 'आरआरबी ग्रुप डी 2025 शिफ्ट 1',
    total_questions: sourceSections.length,
    duration_minutes: 90,
    marks_correct: 1,
    marks_wrong: 0.33,
    ur_cutoff_benchmark: null,
    yt_full_solution_url: null,
    fb_score_thread_url: null,
    tg_pdf_url: null,
    exam_shift_date: '2025-01-12',
    exam_shift_label: 'Shift 1',
    questions: sourceSections.map(([sectionCode, chapterSlug], index) => {
      const questionNo = index + 1;
      const localized = {
        question: index === 0 ? 'Compare A < B & C > D\nsecond line' : `Question ${questionNo}`,
        options: ['Option A', 'Option B', 'Option C', 'Option D'],
        explanation: index === 0 ? '<img src=x onerror=alert(1)>' : `Explanation ${questionNo}`,
      };
      const sourceId = `${slug}-q${String(questionNo).padStart(3, '0')}`;
      return {
        external_id: sourceId,
        question_no: questionNo,
        section_code: sectionCode,
        chapter_slug: chapterSlug,
        part_d_variant: null,
        source_exam: 'RRB Group D 2025',
        exam_date: '2025-01-12',
        shift_label: 'Shift 1',
        en: language === 'en' ? localized : null,
        hi: language === 'hi' ? localized : null,
        correct_index: (index % 4) as 0 | 1 | 2 | 3,
        difficulty: 'medium',
        image_key: index === 0 ? `${slug}/${slug}-q001.webp` : null,
        yt_timestamp_sec: null,
        yt_short_url: null,
        fb_doubt_url: null,
      };
    }),
  };
}

describe('RRB Group D native dataset adapter', () => {
  it('maps bilingual single-language papers, science chapters, marks and static images', () => {
    const english = adaptRrbGroupDPaper(sourcePaper());
    const hindi = adaptRrbGroupDPaper(sourcePaper('hi'), 'https://cdn.example.test');

    expect(english.dataset.exam_slug).toBe(RRB_GROUP_D_DB_EXAM_SLUG);
    expect(english.dataset.test.slug).toBe(testSlug);
    expect(english.dataset.test.set_slug).toBe(testSlug.slice('rrb-group-d-'.length));
    expect(english.dataset.test.language).toBe('en');
    expect(english.dataset.test.kind).toBe('pyq_shift');
    expect(english.dataset.test.marks_wrong).toBe(0.3333333333);
    expect(english.dataset.test.sections.map((section) => section.count)).toEqual([1, 1, 1, 1]);
    expect(english.dataset.test.sections.map((section) => section.subject_key)).toEqual(['science', 'maths', 'reasoning', 'gk']);
    expect(english.dataset.chapters.find((chapter) => chapter.name_en === 'Acids, Bases & Salts')).toMatchObject({
      slug: 'rrb-group-d-science-acids-bases-and-salts',
      subject_key: 'science',
      name_hi: 'अम्ल, क्षार और लवण',
    });
    expect(english.dataset.questions[0]).toMatchObject({
      text: { en: '<p>Compare A &lt; B &amp; C &gt; D<br />second line</p>', hi: null },
      explanation: { en: '&lt;img src=x onerror=alert(1)&gt;', hi: null },
      image_url: '/images/rrb-group-d-v16/rrb-group-d-2025-2025-01-12-shift-1-en/rrb-group-d-2025-2025-01-12-shift-1-en-q001.webp',
      difficulty: 2,
      part_d_variant: null,
    });
    expect(english.imageKeys).toEqual([
      'images/rrb-group-d-v16/rrb-group-d-2025-2025-01-12-shift-1-en/rrb-group-d-2025-2025-01-12-shift-1-en-q001.webp',
    ]);
    expect(english.sourceLabel).toBe('RRB Group D CBT (2018–2025)');
    expect(hindi.language).toBe('hi');
    expect(hindi.dataset.questions[0]?.text).toMatchObject({ en: null, hi: '<p>Compare A &lt; B &amp; C &gt; D<br />second line</p>' });
    expect(hindi.dataset.questions[0]?.image_url).toMatch(/^https:\/\/cdn\.example\.test\/images\//);
  });

  it('keeps current exam section counts separate from historical paper counts', () => {
    expect(RRB_GROUP_D_SECTION_QUESTION_COUNTS).toEqual({ A: 25, B: 25, C: 30, D: 20 });
    expect(RRB_GROUP_D_SECTION_INFO.A).toMatchObject({ subjectKey: 'science', nameEn: 'General Science' });
  });

  it('rejects inconsistent source language, IDs, chapter sections and image paths', () => {
    const mixedLanguage = structuredClone(sourcePaper());
    const first = mixedLanguage.questions[0];
    if (!first) throw new Error('Missing test question.');
    first.hi = first.en;
    expect(() => adaptRrbGroupDPaper(mixedLanguage)).toThrow(/only the paper's EN content/);

    const wrongChapter = structuredClone(sourcePaper());
    const second = wrongChapter.questions[1];
    if (!second) throw new Error('Missing test question.');
    second.chapter_slug = 'acids-bases-and-salts';
    expect(() => adaptRrbGroupDPaper(wrongChapter)).toThrow(/belongs to Section A, not B/);

    const badImage = structuredClone(sourcePaper());
    const image = badImage.questions[0];
    if (!image) throw new Error('Missing test question.');
    image.image_key = '../unsafe.webp';
    expect(() => adaptRrbGroupDPaper(badImage)).toThrow(/image_key/);

    const badId = structuredClone(sourcePaper());
    const question = badId.questions[0];
    if (!question) throw new Error('Missing test question.');
    question.external_id = `${testSlug}-q900`;
    expect(() => adaptRrbGroupDPaper(badId)).toThrow(/external_id/);
  });
});
