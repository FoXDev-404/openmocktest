import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SSC_GD_DB_EXAM_SLUG,
  SSC_GD_SECTION_INFO,
  adaptSscGdPaper,
  formatSscGdDate,
  validateSscGdCollection,
  type AdaptedSscGdPaper,
} from '@/lib/ssc-gd-adapter';
import { SSC_GD_CHAPTERS } from '@/lib/ssc-gd-chapters';

const datasetRoot = resolve(process.cwd(), 'data', 'SSC-GD-2026-OpenMockTest-Enriched-v4');

function readSource(language: 'English' | 'Hindi', filename: string): Record<string, unknown> {
  return JSON.parse(
    readFileSync(resolve(datasetRoot, 'papers', language, filename), 'utf8'),
  ) as Record<string, unknown>;
}

function readAllPapers(imageBaseUrl?: string): AdaptedSscGdPaper[] {
  const papers: AdaptedSscGdPaper[] = [];
  for (const language of ['English', 'Hindi'] as const) {
    const folder = resolve(datasetRoot, 'papers', language);
    for (const filename of readdirSync(folder).filter((name) => name.endsWith('.json')).sort()) {
      papers.push(adaptSscGdPaper(readSource(language, filename), imageBaseUrl));
    }
  }
  return papers;
}

const ASYMMETRIC_SAMPLE = 'ssc-gd-2026-04-27-shift-2';
const EN_80_SAMPLE = 'ssc-gd-2026-04-29-shift-2';
const ALLOWED_TAGS = new Set(['p', 'br', 'u', 'sup', 'sub', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li']);

describe('SSC GD Constable 2026 adapter', () => {
  it('adapts 60Q English and 80Q Hindi editions with suffixed slugs and null partDVariant', () => {
    const en = adaptSscGdPaper(readSource('English', `${ASYMMETRIC_SAMPLE}-en.json`), 'https://cdn.example.test');
    const hi = adaptSscGdPaper(readSource('Hindi', `${ASYMMETRIC_SAMPLE}-hi.json`));

    expect(en.examSlug).toBe(SSC_GD_DB_EXAM_SLUG);
    expect(en.testSlug).toBe(`${ASYMMETRIC_SAMPLE}-en`);
    expect(en.setSlug).toBe('2026-04-27-shift-2-en');
    expect(en.language).toBe('en');
    expect(en.totalQuestions).toBe(60);
    expect(en.durationSec).toBe(2700);
    expect(en.totalMarks).toBe(120);
    expect(en.marksCorrect).toBe(2);
    expect(en.marksWrong).toBe(0.25);
    expect(en.sourcePartDVariant).toBeNull();
    expect(en.questions.every((q) => q.partDVariant === null)).toBe(true);
    expect(en.titleHi).toMatch(/[\u0900-\u097f]/);

    expect(hi.testSlug).toBe(`${ASYMMETRIC_SAMPLE}-hi`);
    expect(hi.setSlug).toBe('2026-04-27-shift-2-hi');
    expect(hi.language).toBe('hi');
    expect(hi.totalQuestions).toBe(80);
    expect(hi.durationSec).toBe(3600);
    expect(hi.totalMarks).toBe(160);
    expect(hi.sourcePartDVariant).toBe('hindi');
    expect(hi.questions.every((q) => q.partDVariant === null)).toBe(true);
    expect(hi.questions.filter((q) => q.sectionCode === 'D')).toHaveLength(20);

    const fig = en.questions.find((q) => q.imageKey);
    expect(fig?.imageKey).toBe('images/ssc-gd-2026-04-27-shift-2/ssc-gd-2026-04-27-shift-2-q016.webp');
    expect(fig?.imageUrl).toBe('https://cdn.example.test/images/ssc-gd-2026-04-27-shift-2/ssc-gd-2026-04-27-shift-2-q016.webp');
    const hiFig = hi.questions.find((q) => q.imageKey);
    expect(hiFig?.imageUrl).toBe('/images/ssc-gd-2026-04-27-shift-2/ssc-gd-2026-04-27-shift-2-q016.webp');
  });

  it('escapes raw <, >, &, preserves entities, converts newlines, and guards against raw HTML', () => {
    const source = readSource('English', `${EN_80_SAMPLE}-en.json`) as {
      questions: Array<{ en: { question: string; options: string[]; explanation: string } }>;
    };
    const mutated = structuredClone(source);
    const first = mutated.questions[0];
    if (!first) throw new Error('Missing source question');
    first.en.question = 'Compare L < D & R &amp; S > T\nline two';
    first.en.options[0] = 'a < b & c > d';
    first.en.explanation = 'Concept: <b>bold</b> and <img src=x onerror=alert(1)>\nStep: ok';

    const adapted = adaptSscGdPaper(mutated);
    expect(adapted.sourcePartDVariant).toBe('english');
    expect(adapted.totalQuestions).toBe(80);
    const q0 = adapted.questions[0];
    expect(q0?.textEn).toBe('<p>Compare L &lt; D &amp; R &amp; S &gt; T<br />line two</p>');
    expect(q0?.optionsEn?.[0]).toBe('a &lt; b &amp; c &gt; d');
    expect(q0?.explanationEn).toBe(
      '<p>Concept: &lt;b&gt;bold&lt;/b&gt; and &lt;img src=x onerror=alert(1)&gt;<br />Step: ok</p>',
    );
  });

  it('validates all 118 papers, 59 shifts (5/7/47), 8,360 Qs, and 186 bundled WebP images', () => {
    const papers = readAllPapers();
    const summary = validateSscGdCollection(papers);

    expect(summary.paperCount).toBe(118);
    expect(summary.shiftCount).toBe(59);
    expect(summary.questionRows).toBe(8360);
    expect(summary.englishQuestions).toBe(3780);
    expect(summary.hindiQuestions).toBe(4580);
    expect(summary.pairShapes).toEqual({ both80: 5, en80hi60: 7, en60hi80: 47, both60: 0 });
    expect(summary.shortPapers).toHaveLength(54);
    expect(summary.imageKeys).toHaveLength(186);

    for (const key of summary.imageKeys) {
      expect(key).toMatch(/^images\/ssc-gd-2026-.*\.webp$/);
      expect(existsSync(resolve(process.cwd(), 'public', key)), `missing public/${key}`).toBe(true);
      expect(existsSync(resolve(datasetRoot, key)), `missing dataset/${key}`).toBe(true);
    }

    let rawNewlines = 0;
    let disallowedTags = 0;
    for (const paper of papers) {
      expect(paper.examSlug).toBe('ssc-gd');
      expect(paper.testSlug).toMatch(/^ssc-gd-2026-\d{2}-\d{2}-shift-[1-3]-(en|hi)$/);
      for (const question of paper.questions) {
        expect(question.partDVariant).toBeNull();
        const fields = [
          question.textEn,
          question.textHi,
          question.explanationEn,
          question.explanationHi,
          ...(question.optionsEn ?? []),
          ...(question.optionsHi ?? []),
        ].filter((v): v is string => typeof v === 'string');
        for (const field of fields) {
          if (field.includes('\n')) rawNewlines += 1;
          for (const match of field.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g)) {
            if (!ALLOWED_TAGS.has((match[1] ?? '').toLowerCase())) disallowedTags += 1;
          }
        }
      }
    }
    expect(rawNewlines).toBe(0);
    expect(disallowedTags).toBe(0);
  }, 20_000);

  it('formats dates and exposes 4 sections and 68 unique chapters', () => {
    expect(formatSscGdDate('2026-04-27', 'en')).toBe('27 Apr 2026');
    expect(formatSscGdDate('2026-05-31', 'hi')).toContain('मई');
    expect(Object.keys(SSC_GD_SECTION_INFO)).toEqual(['A', 'B', 'C', 'D']);
    expect(SSC_GD_CHAPTERS).toHaveLength(68);
    expect(new Set(SSC_GD_CHAPTERS.map((c) => c.slug)).size).toBe(68);
  });

  it('rejects invalid inputs, unknown chapters, mixed languages, and mismatched EN/HI pairs', () => {
    const enSource = readSource('English', `${ASYMMETRIC_SAMPLE}-en.json`);
    const hiSource = readSource('Hindi', `${ASYMMETRIC_SAMPLE}-hi.json`);

    expect(() => adaptSscGdPaper({})).toThrow(/Invalid SSC GD paper/);

    const badChapter = structuredClone(enSource) as { questions: Array<{ chapter_slug: string }> };
    const firstBadChapter = badChapter.questions[0];
    if (!firstBadChapter) throw new Error('Missing source question');
    firstBadChapter.chapter_slug = 'no-such-chapter';
    expect(() => adaptSscGdPaper(badChapter)).toThrow(/Unknown SSC GD chapter/);

    const mixedLang = structuredClone(enSource) as { questions: Array<{ en: unknown; hi: unknown }> };
    const firstMixed = mixedLang.questions[0];
    const firstHi = (hiSource as { questions: Array<{ hi: unknown }> }).questions[0];
    if (!firstMixed || !firstHi) throw new Error('Missing source question');
    firstMixed.hi = firstHi.hi;
    expect(() => adaptSscGdPaper(mixedLang)).toThrow(/exactly one language payload/);

    const en = adaptSscGdPaper(enSource);
    const hi = adaptSscGdPaper(hiSource);
    const badKey = structuredClone(hi);
    const firstBadKey = badKey.questions[0];
    if (!firstBadKey) throw new Error('Missing adapted question');
    firstBadKey.correctIndex = ((firstBadKey.correctIndex + 1) % 4) as 0 | 1 | 2 | 3;
    expect(() => validateSscGdCollection([en, badKey])).toThrow(/correct answer indices differ/);
    expect(() => validateSscGdCollection([en])).toThrow(/missing Hindi paper/);
    expect(() => validateSscGdCollection([en, structuredClone(en)])).toThrow(/Duplicate test slug/);
  });
});
