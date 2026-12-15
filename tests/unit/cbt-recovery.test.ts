import { afterEach, describe, expect, it, vi } from 'vitest';
import { attemptStorageKey, getCbtStore } from '@/store/useCbtStore';

function browser(raw: string | null = null) {
  const tab = new EventTarget();
  const localStorage = {
    getItem: vi.fn(() => raw),
    setItem: vi.fn((_key: string, value: string) => { raw = value; }),
  };
  vi.stubGlobal('window', Object.assign(tab, { localStorage }));
  vi.stubGlobal('document', new EventTarget());
  return { tab, localStorage };
}

describe('CBT recovery', () => {
  const q1 = crypto.randomUUID();
  afterEach(() => vi.unstubAllGlobals());

  it.each(['read', 'write'])('retains in-memory answers on focus after a failed %s', (operation) => {
    const { tab, localStorage } = browser();
    const fail = () => { throw new Error('Storage unavailable'); };
    if (operation === 'write') localStorage.setItem.mockImplementation(fail);
    const store = getCbtStore(`storage-failure-${operation}`);
    store.getState().startTest('hash', q1);
    store.getState().selectOption(q1, 0);
    if (operation === 'read') localStorage.getItem.mockImplementation(fail);
    tab.dispatchEvent(new Event('focus'));
    expect(store.getState()).toMatchObject({ stage: 'runner', responses: { [q1]: { sel: 0 } } });
  });

  const state = {
    clientAttemptUid: crypto.randomUUID(), revision: 8, stage: 'runner', lang: 'hi',
    partD: null, currentIndex: 1, responses: { [q1]: { sel: 0, t: 4, m: true } },
    visited: { [q1]: true }, startedAt: Date.now() - 1000, paperHash: 'hash',
  };

  it('recovers legacy snapshots without allowing saved fields to overwrite actions', () => {
    browser(JSON.stringify({ version: 0, state: { ...state, selectOption: null, submitting: true } }));
    const store = getCbtStore('legacy-snapshot');
    expect(store.getState()).toMatchObject({ ...state, actionRevision: 8, submitting: false });
    store.getState().selectOption(q1, 1);
    expect(store.getState().responses[q1]).toEqual({ sel: 1, t: 4, m: true });
  });

  it('ignores a corrupt high revision from another tab and still adopts later valid saves', () => {
    const { tab, localStorage } = browser(JSON.stringify({ version: 0, state }));
    const slug = 'cross-tab-recovery';
    const key = attemptStorageKey(slug);
    const store = getCbtStore(slug);
    const notify = (newValue: string) => {
      localStorage.setItem(key, newValue);
      tab.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }));
    };
    notify(JSON.stringify({ version: 0, state: { ...state, revision: 999, responses: null } }));
    expect(store.getState().revision).toBe(8);
    store.getState().selectOption(q1, 3);
    expect(JSON.parse(localStorage.getItem() ?? 'null')).toMatchObject({
      state: { revision: 9, responses: { [q1]: { sel: 3 } } },
    });
    notify(JSON.stringify({ version: 0, state: { ...state, revision: 10 } }));
    expect(store.getState().responses[q1]?.sel).toBe(0);
    expect(store.getState().revision).toBe(10);
  });

  it.each([
    { version: 1, state },
    { version: 0, state: { ...state, clientAttemptUid: 'invalid' } },
    { version: 0, state: { ...state, responses: { bogus: { sel: 0, t: 0, m: true } } } },
    { version: 0, state: { ...state, startedAt: 'yesterday' } },
    { version: 0, state: { ...state, responses: { [q1]: { sel: 7, t: -1, m: true } } } },
  ])('rejects unsupported or corrupt attempts at hydration and start #%#', (snapshot) => {
    browser(JSON.stringify(snapshot));
    const store = getCbtStore(crypto.randomUUID());
    expect(store.getState().stage).toBe('blueprint');
    store.getState().startTest('hash', q1);
    expect(store.getState().clientAttemptUid).not.toBe(state.clientAttemptUid);
    expect(store.getState().responses).toEqual({});
  });
});
