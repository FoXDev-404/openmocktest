import { describe, expect, it } from 'vitest';
import { bankCommand, bankQuestion, parseQuestionFile } from '@/lib/question-bank';
import fixture from '../fixtures/valid-dataset.json';

const example = {
  external_id: 'demo', chapter_slug: 'addition', text: { en: '<b onclick="bad()">1 + 2</b><script>bad()</script>' },
  options: { en: ['1', '2', '3', '4'] }, correct_index: 2,
};

describe('question bank input', () => {
  it('accepts normalized v1 and standalone rows with safe bilingual content', () => {
    expect(parseQuestionFile(fixture).success).toBe(true);
    expect(bankQuestion.parse(example).text.en).toBe('<b>1 + 2</b>');
    expect(bankQuestion.safeParse({ ...example, text: { hi: 'एक' }, options: { hi: ['१','२','३','४'] } }).success).toBe(true);
  });
  it.each([
    { options: { en: ['1','2'] } }, { text: { en: '1', hi: '२' } }, { text: {} },
    { text: { en: '<script>bad()</script>' } }, { correct_index: 4 }, { image_url: 'https://other.invalid/a.png' },
    { links: { doubt: 'javascript:bad()' } }, { status: 'published' }, { part_d_variant: 'hindi' },
  ])('rejects invalid content %j', fields => {
    expect(parseQuestionFile([{ ...example, ...fields }]).success).toBe(false);
  });
  it('rejects duplicate IDs and changes sent during approval', () => {
    expect(parseQuestionFile([example, example]).success).toBe(false);
    expect(bankCommand.safeParse({ id: crypto.randomUUID(), action: 'approve', question: example,
      expected: crypto.randomUUID(), baseline: '' }).success).toBe(false);
  });
});
