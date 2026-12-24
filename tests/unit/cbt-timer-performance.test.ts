import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RichText } from '@/components/RichText';
import { CbtRunnerOverlay } from '@/components/cbt/CbtRunnerOverlay';
import * as questionProse from '@/lib/question-prose';
import {
  attemptStorageKey,
  getCbtStore,
  writeAttemptStorageWithStatus,
} from '@/store/useCbtStore';
import { buildAttemptPaperPayload } from '../support/attempt-fixture';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

function createBrowserEnv(initialRaw: string | null = null) {
  const storageMap = new Map<string, string>();
  const tab = new EventTarget();
  const doc = new EventTarget() as EventTarget & { visibilityState: DocumentVisibilityState };
  doc.visibilityState = 'visible';

  const localStorage = {
    getItem: vi.fn((key: string) => storageMap.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      storageMap.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      storageMap.delete(key);
    }),
  };

  vi.stubGlobal('window', Object.assign(tab, { localStorage, location: { href: 'http://localhost/' } }));
  vi.stubGlobal('document', doc);

  return {
    tab,
    doc,
    storageMap,
    localStorage,
    seed(slug: string, raw: string | null = initialRaw) {
      const key = attemptStorageKey(slug);
      if (raw !== null) storageMap.set(key, raw);
    },
  };
}

describe('CBT timer decoupling and debounced persistence', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('tracks live per-question seconds without cloning responses or writing localStorage on 1-second ticks', () => {
    vi.useFakeTimers();
    const { localStorage } = createBrowserEnv();
    const slug = `timer-no-clone-${crypto.randomUUID()}`;
    const q1 = crypto.randomUUID();
    const store = getCbtStore(slug);

    store.getState().startTest('hash-timer-1', q1, 0);
    const initialResponsesRef = store.getState().responses;
    const initialActionRevision = store.getState().actionRevision;
    localStorage.setItem.mockClear();

    const timerListener = vi.fn();
    const unsubscribeTimer = store.getState().subscribeQuestionSeconds(timerListener);
    const storeSubscriber = vi.fn();
    const unsubscribeStore = store.subscribe(storeSubscriber);

    for (let i = 0; i < 10; i += 1) {
      vi.advanceTimersByTime(1_000);
      store.getState().addQuestionSeconds(q1, 1);
    }

    // Regression guard: fails if per-second responses cloning is reintroduced
    expect(store.getState().responses).toBe(initialResponsesRef);
    expect(store.getState().actionRevision).toBe(initialActionRevision);
    expect(storeSubscriber).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalled();
    expect(timerListener).toHaveBeenCalledTimes(10);
    expect(store.getState().getQuestionSeconds(q1)).toBe(10);

    unsubscribeTimer();
    unsubscribeStore();
  });

  it('throttles 100 1-second ticks to 10 or fewer localStorage writes while preserving exact timing', () => {
    vi.useFakeTimers();
    const { localStorage, storageMap } = createBrowserEnv();
    const slug = `timer-throttle-${crypto.randomUUID()}`;
    const key = attemptStorageKey(slug);
    const q1 = crypto.randomUUID();
    const store = getCbtStore(slug);

    store.getState().startTest('hash-throttle', q1, 0);
    localStorage.setItem.mockClear();

    for (let i = 0; i < 100; i += 1) {
      vi.advanceTimersByTime(1_000);
      store.getState().addQuestionSeconds(q1, 1);
    }

    expect(localStorage.setItem.mock.calls.length).toBeGreaterThan(0);
    expect(localStorage.setItem.mock.calls.length).toBeLessThanOrEqual(10);
    expect(store.getState().getQuestionSeconds(q1)).toBe(100);

    // Flush remaining buffered seconds before submit
    const flushed = store.getState().flushPendingQuestionSeconds();
    expect(flushed[q1]?.t).toBe(100);
    const persisted = JSON.parse(storageMap.get(key) ?? 'null') as {
      state: { responses: Record<string, { t: number }> };
    };
    expect(persisted.state.responses[q1]?.t).toBe(100);
  });

  it('flushes pending question seconds before submit, exitOverlay, visibilitychange to hidden, pagehide, and user actions', () => {
    vi.useFakeTimers();
    const { tab, doc, storageMap, localStorage } = createBrowserEnv();
    const slug = `timer-flushes-${crypto.randomUUID()}`;
    const key = attemptStorageKey(slug);
    const q1 = crypto.randomUUID();
    const q2 = crypto.randomUUID();
    const store = getCbtStore(slug);

    store.getState().startTest('hash-flush', q1, 0);

    // 1. User action (selectOption) merges pending seconds and writes synchronously
    localStorage.setItem.mockClear();
    store.getState().addQuestionSeconds(q1, 4);
    expect(localStorage.setItem).not.toHaveBeenCalled();
    store.getState().selectOption(q1, 2);
    expect(store.getState().responses[q1]).toEqual({ sel: 2, t: 4, m: false });
    expect(localStorage.setItem).toHaveBeenCalledTimes(1);

    // 2. visibilitychange to hidden flushes pending seconds
    localStorage.setItem.mockClear();
    store.getState().addQuestionSeconds(q1, 3);
    expect(store.getState().responses[q1]?.t).toBe(4);
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(store.getState().responses[q1]?.t).toBe(7);
    expect(localStorage.setItem).toHaveBeenCalledTimes(1);
    doc.visibilityState = 'visible';

    // 3. pagehide flushes pending seconds
    localStorage.setItem.mockClear();
    store.getState().addQuestionSeconds(q1, 2);
    tab.dispatchEvent(new Event('pagehide'));
    expect(store.getState().responses[q1]?.t).toBe(9);
    expect(localStorage.setItem).toHaveBeenCalledTimes(1);

    // 4. exitOverlay flushes pending seconds
    localStorage.setItem.mockClear();
    store.getState().goToQuestion(1, q2);
    localStorage.setItem.mockClear();
    store.getState().addQuestionSeconds(q2, 5);
    expect(store.getState().responses[q2]).toBeUndefined();
    store.getState().exitOverlay();
    expect(store.getState().stage).toBe('blueprint');
    expect(store.getState().responses[q2]).toEqual({ sel: null, t: 5, m: false });
    expect(localStorage.setItem).toHaveBeenCalledTimes(1);

    // 5. flushPendingQuestionSeconds (called before submit) returns merged responses
    store.getState().resumeOverlay(q2);
    store.getState().addQuestionSeconds(q2, 6);
    const submitResponses = store.getState().flushPendingQuestionSeconds();
    expect(submitResponses[q1]?.t).toBe(9);
    expect(submitResponses[q2]?.t).toBe(11);
    const saved = JSON.parse(storageMap.get(key) ?? 'null') as {
      state: { responses: Record<string, { t: number }> };
    };
    expect(saved.state.responses[q2]?.t).toBe(11);
  });

  it('flushes pending seconds before cross-tab sync without overwriting newer remote actionRevision', () => {
    vi.useFakeTimers();
    const { tab, storageMap } = createBrowserEnv();
    const slug = `timer-crosstab-${crypto.randomUUID()}`;
    const key = attemptStorageKey(slug);
    const q1 = crypto.randomUUID();
    const q2 = crypto.randomUUID();
    const store = getCbtStore(slug);

    store.getState().startTest('hash-crosstab', q1, 0);
    store.getState().selectOption(q1, 0);

    // Accumulate pending seconds locally and trigger focus when storage has same revision
    store.getState().addQuestionSeconds(q1, 5);
    expect(store.getState().responses[q1]?.t).toBe(0);
    tab.dispatchEvent(new Event('focus'));
    expect(store.getState().responses[q1]?.t).toBe(5);

    // Now simulate another tab making a newer user action (higher actionRevision)
    const currentPersisted = JSON.parse(storageMap.get(key) ?? 'null') as {
      version: number;
      state: {
        clientAttemptUid: string;
        revision: number;
        actionRevision: number;
        stage: 'runner';
        lang: 'en';
        partD: null;
        currentIndex: number;
        responses: Record<string, { sel: 0 | 1 | 2 | 3 | null; t: number; m: boolean }>;
        visited: Record<string, boolean>;
        startedAt: number;
        paperHash: string;
      };
    };
    const remotePayload = JSON.stringify({
      version: 0,
      state: {
        ...currentPersisted.state,
        revision: currentPersisted.state.revision + 2,
        actionRevision: currentPersisted.state.actionRevision + 1,
        responses: {
          ...currentPersisted.state.responses,
          [q2]: { sel: 3, t: 2, m: false },
        },
        visited: { ...currentPersisted.state.visited, [q2]: true },
      },
    });

    // Local tab has pending timer seconds before receiving remote storage event
    store.getState().addQuestionSeconds(q1, 4);
    storageMap.set(key, remotePayload);
    tab.dispatchEvent(Object.assign(new Event('storage'), { key, newValue: remotePayload }));

    // Newer remote user action must NOT be overwritten and must be adopted
    const storedAfter = JSON.parse(storageMap.get(key) ?? 'null') as {
      state: { actionRevision: number; responses: Record<string, { sel: number }> };
    };
    expect(storedAfter.state.actionRevision).toBe(currentPersisted.state.actionRevision + 1);
    expect(storedAfter.state.responses[q2]?.sel).toBe(3);
    expect(store.getState().responses[q2]?.sel).toBe(3);
  });

  it('supports trusted revision metadata in writeAttemptStorageWithStatus while keeping Zod validation on existing/external snapshots', () => {
    const { storageMap } = createBrowserEnv();
    const slug = `trusted-meta-${crypto.randomUUID()}`;
    const key = attemptStorageKey(slug);
    const uid = crypto.randomUUID();
    const q1 = crypto.randomUUID();

    const baseState = {
      clientAttemptUid: uid,
      revision: 3,
      actionRevision: 2,
      stage: 'runner' as const,
      lang: 'en' as const,
      partD: null,
      currentIndex: 0,
      responses: { [q1]: { sel: 1 as const, t: 5, m: false } },
      visited: { [q1]: true },
      startedAt: Date.now() - 5_000,
      paperHash: 'hash-meta',
    };
    storageMap.set(key, JSON.stringify({ version: 0, state: baseState }));

    // Stale actionRevision is skipped even when trusted metadata is provided
    expect(
      writeAttemptStorageWithStatus(
        key,
        JSON.stringify({ version: 0, state: { ...baseState, revision: 10, actionRevision: 1 } }),
        { clientAttemptUid: uid, revision: 10, actionRevision: 1, startedAt: baseState.startedAt },
      ),
    ).toBe('skipped');

    // Newer revision is written when trusted metadata is provided
    expect(
      writeAttemptStorageWithStatus(
        key,
        JSON.stringify({ version: 0, state: { ...baseState, revision: 4, actionRevision: 2 } }),
        { clientAttemptUid: uid, revision: 4, actionRevision: 2, startedAt: baseState.startedAt },
      ),
    ).toBe('written');

    // External caller without metadata still rejects corrupt snapshots via Zod
    expect(writeAttemptStorageWithStatus(key, '{"version":0,"state":{"bad":true}}')).toBe('skipped');
  });

  it('memoizes RichText and avoids re-running prose transforms when rendered with identical props', () => {
    expect(typeof RichText).toBe('object');
    expect((RichText as { $$typeof?: symbol }).$$typeof).toBe(Symbol.for('react.memo'));

    const reflowSpy = vi.spyOn(questionProse, 'reflowQuestionProse');
    const cleanSpy = vi.spyOn(questionProse, 'cleanQuestionTypography');

    const proseHtml = renderToStaticMarkup(
      createElement(RichText, { html: '<p>Hello<br>world</p>', questionProse: true }),
    );
    expect(proseHtml).toContain('question-prose');
    expect(proseHtml).toContain('Hello world');
    expect(reflowSpy).toHaveBeenCalledTimes(1);

    const plainHtml = renderToStaticMarkup(
      createElement(RichText, { html: '<p>Plain text</p>' }),
    );
    expect(plainHtml).toContain('Plain text');
    expect(cleanSpy).toHaveBeenCalledTimes(1);
  });

  it('renders isolated countdown and stopwatch elements in CbtRunnerOverlay without subscribing overlay to timer-only revision ticks', () => {
    createBrowserEnv();
    const paper = buildAttemptPaperPayload('en');
    const firstQ = paper.questions[0];
    if (!firstQ) throw new Error('Expected fixture question');
    const store = getCbtStore(`overlay-isolation-${crypto.randomUUID()}`);
    store.getState().startTest('hash-overlay', firstQ.id, 0);
    store.getState().addQuestionSeconds(firstQ.id, 7);

    const html = renderToStaticMarkup(
      createElement(CbtRunnerOverlay, {
        store,
        hydrated: true,
        paper,
        activeQuestions: paper.questions,
        stage: 'runner',
        lang: 'en',
        partD: null,
        startedAt: store.getState().startedAt,
        clientAttemptUid: store.getState().clientAttemptUid,
        candidateName: null,
        isAuthenticated: false,
        onToggleLang: () => {},
      }),
    );

    expect(html).toContain('id="cbt-countdown"');
    expect(html).toContain('id="cbt-q-stopwatch"');
    expect(html).toContain('>00s<');
    expect(store.getState().getQuestionSeconds(firstQ.id)).toBe(7);
    expect(html).toContain('id="cbt-palette"');
  });
});
