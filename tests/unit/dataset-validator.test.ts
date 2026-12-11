import { describe, expect, it } from 'vitest';
import fixture from '../../data/datasets/ssc-gd-full-set-1.json';
import { validateDataset } from '@/lib/validators/dataset';

const r2Base = 'https://assets.openmocktest.example/questions/';

function updateQuestion(fields: Record<string, unknown>, at = 0) {
  return {
    ...fixture,
    questions: fixture.questions.map((question, index) => index === at ? { ...question, ...fields } : question),
  };
}

function issuePaths(input: unknown, imageBase?: string) {
  const parsed = validateDataset(input, imageBase);
  if (parsed.success) throw new Error('Expected the dataset to fail validation.');
  return parsed.error.issues.map((issue) => issue.path.join('.'));
}

describe('dataset validator', () => {
  it('validates the fixture and counts both Part D variants separately', () => {
    const parsed = validateDataset(fixture);
    expect(parsed.success).toBe(true);
    if (!parsed.success) throw parsed.error;
    expect(parsed.data.questions).toHaveLength(25);
    expect(parsed.data.test.sections.reduce((total, section) => total + section.count, 0)).toBe(20);
    expect(parsed.data.questions.filter((item) => item.part_d_variant === 'hindi')).toHaveLength(5);
    expect(parsed.data.questions.filter((item) => item.part_d_variant === 'english')).toHaveLength(5);
  });

  it.each([
    [{ schema_version: 2 }, 'schema_version'],
    [updateQuestion({ options: { en: ['a', 'b', 'c'] } }), 'questions.0.options.en'],
    [updateQuestion({ options: { en: ['a', 'b', 'c', 'd'], hi: ['क', 'ख', 'ग', 'घ', 'ङ'] } }), 'questions.0.options.hi'],
    [updateQuestion({ correct_index: 4 }), 'questions.0.correct_index'],
    [updateQuestion({ external_id: 'ssc-gd-fixture-002' }), 'questions.1.external_id'],
    [updateQuestion({ section: 'C' }), 'test.sections.0.count'],
    [updateQuestion({ chapter_slug: 'missing-chapter' }), 'questions.0.chapter_slug'],
    [updateQuestion({ part_d_variant: 'hindi' }), 'questions.0.part_d_variant'],
    [updateQuestion({ part_d_variant: null }, 15), 'questions.15.part_d_variant'],
    [updateQuestion({ part_d_variant: 'english' }, 15), 'test.sections.3.count'],
    [updateQuestion({ text: { en: 'Text' } }, 15), 'questions.15.text.hi'],
    [updateQuestion({ options: { en: ['a', 'b', 'c', 'd'] } }, 15), 'questions.15.options.hi'],
    [updateQuestion({ image_url: 'not a URL' }), 'questions.0.image_url'],
    [updateQuestion({ image_url: 'http://assets.openmocktest.example/q.png' }), 'questions.0.image_url'],
    [updateQuestion({ image_url: 'https://different.example/q.png' }), 'questions.0.image_url'],
  ])('reports validation errors at the affected path (%s)', (changed, path) => {
    const input = 'schema_version' in changed ? { ...fixture, ...changed } : changed;
    expect(issuePaths(input, r2Base)).toContain(path);
  });

  it('rejects a question whose valid section code is absent from the file', () => {
    const test = { ...fixture.test, sections: fixture.test.sections.slice(1) };
    expect(issuePaths({ ...fixture, test })).toContain('questions.0.section');
  });

  it('accepts a question without Hindi outside Hindi sections', () => {
    const file = updateQuestion({ text: { en: 'Example' }, options: { en: ['a', 'b', 'c', 'd'] } });
    expect(validateDataset(file).success).toBe(true);
  });

  it('accepts images on the configured HTTPS host and rejects images without a configured host', () => {
    const file = updateQuestion({ image_url: 'https://assets.openmocktest.example/q.png' });
    expect(validateDataset(file, r2Base).success).toBe(true);
    expect(issuePaths(file)).toContain('questions.0.image_url');
  });

  it('rejects penalties the database would round', () => {
    const test = { ...fixture.test, marks_wrong: 1 / 3 };
    expect(issuePaths({ ...fixture, test })).toContain('test.marks_wrong');
  });

  it('sanitizes question text, both option lists, passage, and explanation', () => {
    const raw = '<strong onclick="alert(1)" style="color:red">Text</strong><script>alert(1)</script>';
    const file = updateQuestion({
      text: { en: raw, hi: raw },
      options: { en: [raw, 'b', 'c', 'd'], hi: [raw, 'ख', 'ग', 'घ'] },
      passage: { en: raw, hi: null },
      explanation: { en: raw, hi: '' },
    });
    const parsed = validateDataset(file);
    if (!parsed.success) throw parsed.error;
    const [item] = parsed.data.questions;
    expect(item?.text).toEqual({ en: '<strong>Text</strong>', hi: '<strong>Text</strong>' });
    expect(item?.options.en[0]).toBe('<strong>Text</strong>');
    expect(item?.options.hi?.[0]).toBe('<strong>Text</strong>');
    expect(item?.passage).toEqual({ en: '<strong>Text</strong>', hi: null });
    expect(item?.explanation).toEqual({ en: '<strong>Text</strong>', hi: '' });
  });

  it('rejects a required question stem emptied by sanitization', () => {
    const file = updateQuestion({ text: { en: '<script>only code</script>' } });
    expect(issuePaths(file)).toContain('questions.0.text.en');
  });
});
