import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/valid-dataset.json';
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
  it('validates a bilingual dataset fixture', () => {
    const parsed = validateDataset(fixture);
    expect(parsed.success).toBe(true);
    if (!parsed.success) throw parsed.error;
    expect(parsed.data.questions).toHaveLength(1);
    expect(parsed.data.test.sections.reduce((total, section) => total + section.count, 0)).toBe(1);
  });

  it.each([
    [{ schema_version: 2 }, 'schema_version'],
    [updateQuestion({ options: { en: ['a', 'b', 'c'] } }), 'questions.0.options.en'],
    [updateQuestion({ options: { en: ['a', 'b', 'c', 'd'], hi: ['क', 'ख', 'ग', 'घ', 'ङ'] } }), 'questions.0.options.hi'],
    [updateQuestion({ correct_index: 4 }), 'questions.0.correct_index'],
    [{ ...fixture, questions: [...fixture.questions, { ...fixture.questions[0], external_id: 'fixture-question-001' }] }, 'questions.1.external_id'],
    [updateQuestion({ section: 'C' }), 'test.sections.0.count'],
    [updateQuestion({ chapter_slug: 'missing-chapter' }), 'questions.0.chapter_slug'],
    [updateQuestion({ part_d_variant: 'hindi' }), 'questions.0.part_d_variant'],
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
    const file = updateQuestion({
      text: { en: 'Example', hi: null },
      options: { en: ['a', 'b', 'c', 'd'], hi: null },
    });
    expect(validateDataset(file).success).toBe(true);
  });

  it('requires Hindi content in Hindi subject sections', () => {
    const file = {
      ...fixture,
      test: {
        ...fixture.test,
        sections: fixture.test.sections.map((section) => ({ ...section, subject_key: 'hindi' })),
      },
      questions: fixture.questions.map((question) => ({
        ...question,
        text: { en: 'Example', hi: null },
        options: { en: ['a', 'b', 'c', 'd'], hi: null },
      })),
    };
    expect(issuePaths(file)).toContain('questions.0.text.hi');
  });

  it('accepts one-language papers when the test language is declared', () => {
    const file = {
      ...fixture,
      test: { ...fixture.test, language: 'hi' },
      questions: fixture.questions.map((question) => ({
        ...question,
        text: { en: null, hi: question.text.hi },
        options: { en: null, hi: question.options.hi },
      })),
    };
    expect(validateDataset(file).success).toBe(true);
    expect(issuePaths({
      ...file,
      questions: [{ ...file.questions[0], text: { en: null, hi: null }, options: { en: null, hi: null } }],
    })).toContain('questions.0.text.hi');
  });

  it('accepts images on the configured HTTPS host and rejects images without a configured host', () => {
    const file = updateQuestion({ image_url: 'https://assets.openmocktest.example/q.png' });
    expect(validateDataset(file, r2Base).success).toBe(true);
    expect(issuePaths(file)).toContain('questions.0.image_url');
  });

  it('accepts one-third penalties at database precision and rejects excess precision', () => {
    const test = { ...fixture.test, marks_wrong: Number((1 / 3).toFixed(10)) };
    expect(validateDataset({ ...fixture, test }).success).toBe(true);
    expect(issuePaths({ ...fixture, test: { ...test, marks_wrong: 1 / 3 } })).toContain('test.marks_wrong');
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
    expect(item?.options.en?.[0]).toBe('<strong>Text</strong>');
    expect(item?.options.hi?.[0]).toBe('<strong>Text</strong>');
    expect(item?.passage).toEqual({ en: '<strong>Text</strong>', hi: null });
    expect(item?.explanation).toEqual({ en: '<strong>Text</strong>', hi: '' });
  });

  it('rejects a required question stem emptied by sanitization', () => {
    const file = updateQuestion({ text: { en: '<script>only code</script>', hi: 'हिंदी' } });
    expect(issuePaths(file)).toContain('questions.0.text.en');
  });
});
