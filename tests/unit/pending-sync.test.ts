import { afterEach, expect, it, vi } from 'vitest';
import {
  clearUnsyncedAttempt, loadUnsyncedAttempt, saveUnsyncedAttempt, UNSYNCED_ATTEMPT_KEY,
} from '@/store/useCbtStore';

function attempt(testSlug: string) {
  return {
    testSlug, clientAttemptUid: crypto.randomUUID(), lang: 'en' as const,
    partD: null, responses: {}, timeTakenSec: 12, submittedAt: new Date().toISOString(),
  };
}

afterEach(() => vi.unstubAllGlobals());

it('keeps legacy attempts separate from other papers and protects a newer retry during sync', () => {
  const a = attempt('paper-a');
  const b = attempt('paper-b');
  const next = attempt('paper-a');
  const data = new Map([[UNSYNCED_ATTEMPT_KEY, JSON.stringify(a)]]);
  vi.stubGlobal('window', { localStorage: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, raw: string) => data.set(key, raw),
    removeItem: (key: string) => data.delete(key),
  } });
  expect(loadUnsyncedAttempt(b.testSlug)).toBeNull();
  saveUnsyncedAttempt(b);
  expect(loadUnsyncedAttempt(a.testSlug)).toEqual(a);
  saveUnsyncedAttempt(next);
  clearUnsyncedAttempt(a);
  expect(loadUnsyncedAttempt(a.testSlug)).toEqual(next);
  clearUnsyncedAttempt(next);
  expect(loadUnsyncedAttempt(a.testSlug)).toBeNull();
  expect(loadUnsyncedAttempt(b.testSlug)).toEqual(b);
});

it('retains the pending result in the current tab if writes are denied', () => {
  const paper = attempt('private-session');
  vi.stubGlobal('window', { localStorage: { setItem() { throw new Error('Quota'); } } });
  saveUnsyncedAttempt(paper);
  expect(loadUnsyncedAttempt(paper.testSlug)).toEqual(paper);
  clearUnsyncedAttempt(paper);
});
