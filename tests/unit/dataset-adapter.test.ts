import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adaptNtpcPaper } from '@/lib/dataset-adapter';
import { validateDataset } from '@/lib/validators/dataset';

const datasetRoot = resolve(
  process.cwd(),
  'data',
  'RRB-NTPC-Graduate-CBT1-Dataset-CEN-06-2025-With-Explanations',
);

function readPaper(language: 'English' | 'Hindi', filename: string): unknown {
  const path = resolve(datasetRoot, 'papers', language, filename);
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
});
