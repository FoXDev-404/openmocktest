import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adaptNtpcPaper } from '@/lib/dataset-adapter';
import { reflowQuestionProse } from '@/lib/question-prose';
import { validateDataset } from '@/lib/validators/dataset';

const datasetRoot = resolve(
  process.cwd(),
  'data',
  'RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean',
);

const undergraduateRoot = resolve(process.cwd(), 'data', 'RRB-NTPC-UG-CBT1-CEN-06-2024-Clean');

function readPaper(language: 'English' | 'Hindi', filename: string, root = datasetRoot): unknown {
  const path = resolve(root, 'papers', language, filename);
  return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}

describe('NTPC dataset adapter', () => {
  it.each([
    ['English', 'rrb-ntpc-graduate-2026-03-16-shift-1-en.json', 'en'],
    ['Hindi', 'rrb-ntpc-graduate-2026-03-16-shift-1-hi.json', 'hi'],
  ] as const)('normalizes the source paper without changing its answer keys (%s)', (folder, filename, language) => {
    const source = readPaper(folder, filename);
    const sourceRecord = source as {
      questions: Array<{ correct_index: number; en: unknown; hi: unknown }>;
    };
    const adapted = adaptNtpcPaper(source);
    const first = adapted.dataset.questions[0];

    expect(adapted.language).toBe(language);
    expect(adapted.dataset.exam_slug).toBe('rrb-ntpc');
    expect(adapted.dataset.test.set_slug).toBe(`graduate-2026-03-16-shift-1-${language}`);
    expect(adapted.dataset.test.language).toBe(language);
    expect(adapted.dataset.questions).toHaveLength(100);
    expect(first?.correct_index).toBe(sourceRecord.questions[0]?.correct_index);
    expect(Boolean(first?.text[language])).toBe(true);
    expect(first?.text[language === 'en' ? 'hi' : 'en']).toBeNull();
    expect(adapted.dataset.test.marks_wrong).toBe(0.3333333333);
    expect(validateDataset(adapted.dataset).success).toBe(true);
  });

  it.each([['English', 'en', 'Concept:'], ['Hindi', 'hi', 'अवधारणा:']] as const)(
    'imports %s UG answers and explanations under a distinct NTPC route', (folder, language, heading) => {
      const setSlug = `undergraduate-2025-08-07-shift-1-${language}`;
      const source = readPaper(folder, `rrb-ntpc-${setSlug}.json`, undergraduateRoot) as {
        questions: Array<{ correct_index: number }>;
      };
      const adapted = adaptNtpcPaper(source);
      const result = validateDataset(adapted.dataset);
      expect(result.success).toBe(true);
      expect(adapted.sourceLabel).toContain('CEN 06/2024');
      expect(adapted.imageKeys).toEqual([]);
      expect(result.data?.test).toMatchObject({ set_slug: setSlug, language, marks_wrong: 0.3333333333 });
      expect(result.data?.questions.map((q) => q.correct_index)).toEqual(source.questions.map((q) => q.correct_index));
      const first = result.data?.questions[0];
      expect(first?.image_url).toBeNull();
      expect(first?.explanation?.[language]).toContain(heading);
      expect(first?.explanation?.[language]).toContain('<br');
    },
  );

  it('keeps intentional breaks and literal inequalities as safe text', () => {
    const source = readPaper('English', 'rrb-ntpc-graduate-2026-03-16-shift-1-en.json') as {
      questions: Array<{ en: { question: string; options: string[]; explanation: string } }>;
    };
    const record = source.questions[0]?.en;
    if (!record) throw new Error('Missing fixture question');
    record.question = '\u200bCompare T<M and A&gt;B<br>then choose one.';
    record.options[0] = 'Answer one<BR />or answer two';
    record.explanation = 'Core Concept: T<M<br>Step-by-Step Solution: A>B<br>Why Other Options Are Incorrect: <img src=x onerror=alert(1)>';
    const validated = validateDataset(adaptNtpcPaper(source).dataset);
    expect(validated.success).toBe(true);
    const q = validated.data?.questions[0];
    expect(q?.text.en).toBe('<p>Compare T&lt;M and A&gt;B<br />then choose one.</p>');
    expect(q?.options.en?.[0]).toBe('<p>Answer one<br />or answer two</p>');
    expect(reflowQuestionProse(q?.text.en ?? '')).toBe('<p>Compare T&lt;M and A&gt;B then choose one.</p>');
    expect(reflowQuestionProse(q?.options.en?.[0] ?? '')).toBe('<p>Answer one or answer two</p>');
    expect(q?.explanation?.en).toContain('Incorrect: &lt;img src=x onerror=alert(1)&gt;');
  });

  it('removes stray invisible characters without changing Devanagari conjuncts', () => {
    const source = readPaper('Hindi', 'rrb-ntpc-graduate-2026-03-16-shift-1-hi.json') as {
      questions: Array<{ hi: { question: string; options: string[]; explanation: string } }>;
    };
    const record = source.questions[0]?.hi;
    if (!record) throw new Error('Missing Hindi question');
    record.question = '\u200bABC\u200cD और उद्\u200cदेशिका';
    record.options[0] = 'Mining &amp; Quarrying\u200b';
    record.explanation = 'AB\u200dC तथा क्\u200dष';

    const question = validateDataset(adaptNtpcPaper(source).dataset).data?.questions[0];
    expect(question?.text.hi).toBe('ABCD और उद्\u200cदेशिका');
    expect(question?.options.hi?.[0]).toBe('Mining &amp; Quarrying');
    expect(question?.explanation?.hi).toBe('ABC तथा क्\u200dष');
  });

  it('serves a retained diagram from bundled assets or the configured image host', () => {
    const source = readPaper('English', 'rrb-ntpc-graduate-2026-03-16-shift-3-en.json');
    const image = '/images/rrb-ntpc-graduate-2026-03-16-shift-3-en/q094.png';
    const bundled = validateDataset(adaptNtpcPaper(source).dataset);
    expect(bundled.success).toBe(true);
    expect(bundled.data?.questions[93]?.image_url).toBe(image);
    const host = 'https://images.example.test';
    const remote = validateDataset(adaptNtpcPaper(source, host).dataset, host);
    expect(remote.success).toBe(true);
    expect(remote.data?.questions[93]?.image_url).toBe(host + image);
  });
});
