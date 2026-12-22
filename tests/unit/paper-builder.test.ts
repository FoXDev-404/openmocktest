import { describe, expect, it } from 'vitest';
import { paperDraft, paperStats, type PaperDraft, type PickedQuestion } from '@/lib/paper-builder';

const section = { id: crypto.randomUUID(), code: 'D', subjectKey: 'hindi' as const, questionCount: 1 };
const hindi: PickedQuestion = {
  id: crypto.randomUUID(), externalId: 'q-hi', chapter: 'grammar', subject: 'hindi', sectionCode: 'D',
  textHi: 'प्रश्न', textEn: null, optionsHi: ['क','ख','ग','घ'], optionsEn: null, imageUrl: null,
  passageEn: null, passageHi: null, partDVariant: 'hindi',
};
const english: PickedQuestion = {
  ...hindi, id: crypto.randomUUID(), subject: 'english', externalId: 'q-en', textHi: null,
  optionsHi: null, textEn: 'Question', optionsEn: ['A','B','C','D'], partDVariant: 'english',
};
const paper: PaperDraft = {
  id: crypto.randomUUID(), kind: 'paper', examId: crypto.randomUUID(), slug: 'exam-1', setSlug: 'set-1',
  titleEn: 'Paper', titleHi: 'पेपर', durationSec: 600, marksCorrect: '2.00', marksWrong: '0.3333333333',
  language: null, sourceLabel: '', paperKind: 'full', sections: [{ sectionId: section.id, ids: [hindi.id, english.id] }],
};
const bank = new Map([[hindi.id, hindi], [english.id, english]]);

describe('paper assembly', () => {
  it('counts one Part D language per attempt and preserves the source marking precision', () => {
    expect(paperDraft.parse(paper)).toEqual(paper);
    expect(paperStats(paper, [section], bank)).toEqual({ total: 1, marks: 2, issues: [] });
  });
  it('flags missing translations, unmatched variants and incomplete PYQ metadata', () => {
    const partial = { ...paper, paperKind: 'pyq_shift' as const, sections: [{ sectionId: section.id, ids: [hindi.id] }] };
    expect(paperStats(partial, [section], bank).issues).toEqual(expect.arrayContaining(['source', 'variant']));
    const single = new Map([[hindi.id, { ...hindi, partDVariant: null }]]);
    expect(paperStats(partial, [section], single).issues).toContain('language');
    expect(paperStats({ ...partial, language: 'hi', sourceLabel: 'Shift 1' }, [section], single).issues).toEqual([]);
    expect(paperStats(paper, [section], single).issues).toContain('missing');
  });
  it('rejects forged totals, duplicate membership, unsafe slugs and invalid scoring', () => {
    for (const invalid of [
      { totalMarks: 100 }, { slug: '../test' }, { marksCorrect: '0' }, { durationSec: -1 },
      { sections: [...paper.sections, ...paper.sections] },
      { sections: [...paper.sections, { sectionId: crypto.randomUUID(), ids: [hindi.id] }] },
    ]) expect(paperDraft.safeParse({ ...paper, ...invalid }).success).toBe(false);
  });
});
