import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SSC_CGL_DB_EXAM_SLUG,
  SSC_CGL_SECTION_INFO,
  adaptSscCglPaper,
  formatSscCglDate,
  validateSscCglCollection,
  type AdaptedSscCglPaper,
} from '@/lib/ssc-cgl-adapter';
import { SSC_CGL_CHAPTERS } from '@/lib/ssc-cgl-chapters';

const datasetRoot = resolve(process.cwd(), 'data', 'SSC-CGL-Tier1-2025-OpenMockTest-Enriched-v9-FINAL');

function readSource(language: 'English' | 'Hindi', filename: string): Record<string, unknown> {
  return JSON.parse(
    readFileSync(resolve(datasetRoot, 'papers', language, filename), 'utf8'),
  ) as Record<string, unknown>;
}

function readAllPapers(imageBaseUrl?: string): AdaptedSscCglPaper[] {
  const papers: AdaptedSscCglPaper[] = [];
  for (const language of ['English', 'Hindi'] as const) {
    const folder = resolve(datasetRoot, 'papers', language);
    for (const filename of readdirSync(folder).filter((name) => name.endsWith('.json')).sort()) {
      papers.push(adaptSscCglPaper(readSource(language, filename), imageBaseUrl));
    }
  }
  return papers;
}

const SAMPLE = 'ssc-cgl-2025-09-12-shift-1';

describe('SSC CGL Tier 1 2025 adapter', () => {
  it.each([
    ['English', `${SAMPLE}-en.json`, 'en'],
    ['Hindi', `${SAMPLE}-hi.json`, 'hi'],
  ] as const)('adapts the %s paper with localized titles and only its own language', (folder, filename, language) => {
    const source = readSource(folder, filename) as {
      test_slug: string;
      exam_shift_date: string;
      exam_shift_label: string;
      questions: Array<{
        external_id: string;
        correct_index: number;
        difficulty: string | null;
        chapter_slug: string;
        section_code: string;
        en: { question: string } | null;
        hi: { question: string } | null;
      }>;
    };
    const adapted = adaptSscCglPaper(source, 'https://cdn.example.test');

    expect(adapted.testSlug).toBe(source.test_slug);
    expect(adapted.setSlug).toBe('2025-09-12-shift-1-' + language);
    expect(adapted.language).toBe(language);
    expect(adapted.durationSec).toBe(3600);
    expect(adapted.totalQuestions).toBe(100);
    expect(adapted.totalMarks).toBe(200);
    expect(adapted.marksCorrect).toBe(2);
    expect(adapted.marksWrong).toBe(0.5);
    expect(adapted.shiftDate).toBe('2025-09-12');
    expect(adapted.shiftLabel).toBe(source.exam_shift_label);
    expect(adapted.sourceLabel).toBe('SSC CGL Tier 1 2025');
    expect(adapted.titleEn).toBe(
      `SSC CGL Tier 1 (12 Sep 2025, Shift 1) - ${language === 'en' ? 'English' : 'Hindi'}`,
    );
    expect(adapted.titleHi).toContain('12 सितंबर 2025');
    expect(adapted.titleHi).toContain('शिफ्ट 1');
    expect(adapted.titleHi).toContain(language === 'en' ? 'अंग्रेज़ी' : 'हिंदी');
    expect(adapted.titleHi).not.toBe(adapted.titleEn);
    expect(adapted.questions).toHaveLength(100);

    const difficulties = { easy: 1, medium: 2, hard: 3 } as const;
    for (const [index, question] of adapted.questions.entries()) {
      const record = source.questions[index];
      if (!record) throw new Error(`Missing source question ${index}`);
      expect(question.externalId).toBe(record.external_id);
      expect(question.correctIndex).toBe(record.correct_index);
      expect(question.chapterSlug).toBe(record.chapter_slug);
      expect(question.sectionCode).toBe(record.section_code);
      expect(question.difficulty).toBe(record.difficulty ? difficulties[record.difficulty as keyof typeof difficulties] : null);
      expect(question.partDVariant).toBeNull();
      expect(question.sourceExam).toBe('SSC CGL Tier 1 2025');
      expect(question.sourceDate).toBe('2025-09-12');
      if (language === 'en') {
        expect(question.textEn).toBeTruthy();
        expect(question.textHi).toBeNull();
        expect(question.optionsEn).toHaveLength(4);
        expect(question.optionsHi).toBeNull();
        expect(question.explanationEn).toBeTruthy();
        expect(question.explanationHi).toBeNull();
      } else {
        expect(question.textHi).toBeTruthy();
        expect(question.textEn).toBeNull();
        expect(question.optionsHi).toHaveLength(4);
        expect(question.optionsEn).toBeNull();
        expect(question.explanationHi).toBeTruthy();
        expect(question.explanationEn).toBeNull();
      }
    }
  });

  it('keeps multi-line prose, escapes literal markup, and maps bundled diagrams', () => {
    const source = readSource('English', `${SAMPLE}-en.json`) as {
      questions: Array<{
        question_no: number;
        image_key: string | null;
        en: { question: string; options: string[]; explanation: string };
      }>;
    };
    const adapted = adaptSscCglPaper(source, 'https://cdn.example.test');

    const first = adapted.questions[0];
    expect(first?.textEn).toBe(
      '<p>In the following question, select the related word from the given alternatives.<br />Watt : Power :: Pascal : ?</p>',
    );
    expect(first?.explanationEn?.startsWith('<p>Core Concept:')).toBe(true);
    expect(first?.explanationEn).toContain('<br />Step-by-Step Solution:');

    const diagram = adapted.questions.find((question) => question.imageKey);
    expect(diagram?.imageKey).toBe('images/ssc-cgl-2025-09-12-shift-1/q054.png');
    expect(diagram?.imageUrl).toBe('https://cdn.example.test/images/ssc-cgl-2025-09-12-shift-1/q054.png');
    expect(adapted.imageKeys).toEqual(['images/ssc-cgl-2025-09-12-shift-1/q054.png']);

    const mutated = structuredClone(source);
    const record = mutated.questions[0];
    if (!record) throw new Error('Missing source question');
    record.en.question = 'Compare T<M & A>B\nline two';
    record.en.options[0] = 'x < y & z > w';
    record.en.explanation = 'Core <b>bold</b> and <img src=x onerror=alert(1)> & more';
    const escaped = adaptSscCglPaper(mutated).questions[0];
    expect(escaped?.textEn).toBe('<p>Compare T&lt;M &amp; A&gt;B<br />line two</p>');
    expect(escaped?.optionsEn?.[0]).toBe('x &lt; y &amp; z &gt; w');
    expect(escaped?.explanationEn).toBe(
      'Core &lt;b&gt;bold&lt;/b&gt; and &lt;img src=x onerror=alert(1)&gt; &amp; more',
    );
  });

  it('validates all 92 source papers, 46 EN/HI pairs, and 12 diagram keys', () => {
    const papers = readAllPapers('https://openmocktest.rajpal010304.workers.dev');
    const summary = validateSscCglCollection(papers);

    expect(summary.paperCount).toBe(92);
    expect(summary.shiftCount).toBe(46);
    expect(summary.questionRows).toBe(9092);
    expect(summary.questionPairs).toBe(4546);
    expect(summary.imageKeys).toHaveLength(12);
    expect(summary.imageKeys.every((key) => key.startsWith('images/ssc-cgl-'))).toBe(true);
    expect(summary.incompleteShifts).toHaveLength(7);
    expect(summary.incompleteShifts.map((shift) => shift.questionCount).sort((a, b) => a - b)).toEqual([
      75, 88, 94, 96, 96, 98, 99,
    ]);
    for (const paper of papers) {
      expect(paper.testSlug.startsWith(`${SSC_CGL_DB_EXAM_SLUG}-`)).toBe(true);
      expect(paper.questions.length).toBe(paper.totalQuestions);
      if (paper.totalQuestions === 100) {
        const sectionCounts = new Map<string, number>();
        for (const question of paper.questions) {
          sectionCounts.set(question.sectionCode, (sectionCounts.get(question.sectionCode) ?? 0) + 1);
        }
        expect([...sectionCounts.entries()].sort()).toEqual([
          ['A', 25], ['B', 25], ['C', 25], ['D', 25],
        ]);
      }
    }
  });

  it('formats English and Hindi shift dates and exposes the four sections', () => {
    expect(formatSscCglDate('2025-09-12', 'en')).toBe('12 Sep 2025');
    expect(formatSscCglDate('2025-10-14', 'hi')).toContain('14');
    expect(formatSscCglDate('2025-10-14', 'hi')).toContain('2025');
    expect(Object.keys(SSC_CGL_SECTION_INFO)).toEqual(['A', 'B', 'C', 'D']);
    expect(Object.values(SSC_CGL_SECTION_INFO).map((section) => section.subjectKey)).toEqual([
      'reasoning', 'gk', 'maths', 'english',
    ]);
    expect(new Set(SSC_CGL_CHAPTERS.map((chapter) => chapter.slug)).size).toBe(SSC_CGL_CHAPTERS.length);
  });

  it('rejects invalid source rows, unknown chapters, and mismatched EN/HI pairs', () => {
    const enSource = readSource('English', `${SAMPLE}-en.json`);
    const hiSource = readSource('Hindi', `${SAMPLE}-hi.json`);

    expect(() => adaptSscCglPaper({})).toThrow(/Invalid SSC CGL paper/);

    const badChapter = structuredClone(enSource) as {
      questions: Array<{ chapter_slug: string }>;
    };
    const first = badChapter.questions[0];
    if (!first) throw new Error('Missing source question');
    first.chapter_slug = 'not-a-real-chapter';
    expect(() => adaptSscCglPaper(badChapter)).toThrow(/Unknown SSC CGL chapter/);

    const en = adaptSscCglPaper(enSource);
    const hi = adaptSscCglPaper(hiSource);

    const changedAnswer = structuredClone(hi);
    const changedQuestion = changedAnswer.questions[0];
    if (!changedQuestion) throw new Error('Missing adapted question');
    changedQuestion.correctIndex = ((changedQuestion.correctIndex + 1) % 4) as 0 | 1 | 2 | 3;
    expect(() => validateSscCglCollection([en, changedAnswer])).toThrow(/correct answer indices differ/);

    expect(() => validateSscCglCollection([en])).toThrow(/missing Hindi paper/);
    expect(() => validateSscCglCollection([en, structuredClone(en)])).toThrow(/Duplicate test slug/);
  });
});
