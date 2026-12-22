import { describe, expect, it } from 'vitest';
import { buildQuestionReport, issueTypes, reportInput, questionReportHref, reportContext } from '@/lib/question-report';

const paper = { examSlug: 'rrb-ntpc', slug: 'rrb-ntpc-graduate-2026-03-16-shift-1-hi', language: 'hi' } as const;
const question = { id: crypto.randomUUID(), externalId: paper.slug + '-q003' };
const href = questionReportHref(paper, question, 3, 'en');
const context = reportContext(new URL(href, 'https://example.org').searchParams);
const fields = { ...context, details: 'कृपया जाँच करें & review', issueType: issueTypes[0] };

describe('student question reports', () => {
  it('accepts a guest report without account fields and rejects staff-only changes', () => {
    const input = buildQuestionReport(fields, context)?.input;
    expect(reportInput.parse(input).id).toBe(question.id);
    for (const extra of [{ state: 'resolved' }, { questionNo: '0' }, { details: 'x'.repeat(501) }, { id: 'not-a-uuid' }]) {
      expect(reportInput.safeParse({ ...input, ...extra }).success).toBe(false);
    }
  });

  it('preserves the fixed paper language and question identifiers in all issue categories', () => {
    expect(issueTypes).toHaveLength(10);
    for (const issueType of issueTypes) {
      const report = buildQuestionReport({ ...fields, issueType }, context);
      expect(report?.summary).toContain('Date: 2026-03-16\nShift: 1\nQuestion #: 3');
      expect(report?.summary).toContain('Language: Hindi');
      expect(report?.summary).toContain('Issue: ' + issueType);
      expect(report?.summary).toContain(question.id);
      expect(report?.summary).toContain(question.externalId);
      expect(new URL(report?.href ?? '').searchParams.get('body')).toContain(fields.details);
    }
  });

  it('detaches stale IDs if a student changes the question or paper', () => {
    for (const changed of [{ questionNo: '4' }, { lang: 'en' }, { paper: 'another-paper' }, { exam: 'ssc-gd' }]) {
      const report = buildQuestionReport({ ...fields, ...changed }, context);
      expect(report?.input).not.toHaveProperty('id');
      expect(report?.input).not.toHaveProperty('source');
      expect(report?.summary).not.toContain(question.id);
      expect(report?.summary).not.toContain(question.externalId);
    }
  });

  it('blocks invalid metadata and bounds free text', () => {
    const query = new URLSearchParams('exam=bad&paper=a%0D%0Ab&q=0&source=a%0Ab&qid=invalid');
    expect(reportContext(query)).toMatchObject({ exam: 'other', paper: '', questionNo: '', id: undefined, source: undefined });
    for (const changed of [{ questionNo: '-1' }, { paper: ' ' }, { issueType: 'Bad' }, { details: 'x'.repeat(501) }]) {
      expect(buildQuestionReport({ ...fields, ...changed }, context)).toBeNull();
    }
  });
});
