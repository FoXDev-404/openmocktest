import { describe, expect, it } from 'vitest';
import { allowedFaqActions, faqCommand, faqKey, type FaqEvent } from '@/lib/faq-review';

const content = { questionEn: 'Free?', answerEn: 'Yes', questionHi: 'मुफ़्त?', answerHi: 'हाँ' };
const draft: FaqEvent = {
  id: '10000000-0000-4000-8000-000000000001', faqKey, action: 'save',
  authorId: 'writer', actorId: 'writer', content, reason: null,
  version: 1, sequence: 1, createdAt: new Date(),
};

describe('homepage FAQ workflow', () => {
  it('allows partial drafts but requires both languages before review or direct publishing', () => {
    const partial = { ...content, answerHi: '' };
    expect(faqCommand.safeParse({ action: 'save', expected: null, content: partial }).success).toBe(true);
    expect(allowedFaqActions('super_admin', 'owner', { ...draft, content: partial })).toEqual(['save']);
    expect(allowedFaqActions('content_editor', 'writer', draft)).toEqual(['save', 'submit']);
  });

  it('requires a reason for returns and rejects forged content on a decision', () => {
    const expected = draft.id;
    expect(faqCommand.safeParse({ action: 'return', expected, reason: '  ' }).success).toBe(false);
    expect(faqCommand.safeParse({ action: 'approve', expected, content }).success).toBe(false);
    expect(faqCommand.safeParse({ action: 'publish', expected, actorId: 'owner' }).success).toBe(false);
    expect(faqCommand.safeParse({ action: 'direct', expected }).success).toBe(true);
  });

  it('limits review to a different reviewer and publishing to approved content', () => {
    const review = { ...draft, action: 'submit' } as const;
    expect(allowedFaqActions('reviewer', 'writer', review)).toEqual([]);
    expect(allowedFaqActions('reviewer', 'other', review)).toEqual(['approve', 'return']);
    expect(allowedFaqActions('admin', 'publisher', review)).toEqual([]);
    expect(allowedFaqActions('question_manager', 'manager', review)).toEqual([]);
    expect(allowedFaqActions('admin', 'publisher', { ...review, action: 'approve' })).toEqual(['publish']);
    expect(allowedFaqActions('admin', 'publisher', draft)).toEqual([]);
  });

  it('reserves direct publishing for the owner and prevents repeat requests', () => {
    expect(allowedFaqActions('super_admin', 'owner', draft)).toContain('direct');
    for (const action of ['publish', 'direct'] as const) {
      expect(allowedFaqActions('super_admin', 'owner', { ...draft, action })).toEqual(['save']);
    }
  });
});
