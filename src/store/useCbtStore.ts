'use client';

import { createStore, type StoreApi } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { z } from 'zod';
import type {
  AttemptResponses,
  GradeResponse,
  Lang,
  OptionIndex,
  PartDChoice,
  SubmitAttemptResponse,
} from '@/types/domain';

export type CbtStage = 'blueprint' | 'runner';

export type UnsyncedAttempt = {
  testSlug: string;
  lang: Lang;
  partD: PartDChoice | null;
  responses: AttemptResponses;
  timeTakenSec: number;
  clientAttemptUid: string;
  submittedAt: string;
};

export type StoredResultPayload = (GradeResponse | SubmitAttemptResponse) & {
  savedAt: string;
};

export type CbtSaveStatus = 'saved' | 'error';

export type CbtPersistedData = {
  clientAttemptUid: string;
  revision: number;
  actionRevision: number;
  stage: CbtStage;
  lang: Lang;
  partD: PartDChoice | null;
  currentIndex: number;
  responses: AttemptResponses;
  visited: Record<string, boolean>;
  startedAt: number | null;
  paperHash: string | null;
};

export type CbtStoreState = CbtPersistedData & {
  submitting: boolean;
  saveStatus: CbtSaveStatus;
  setLang: (lang: Lang) => void;
  setPartD: (partD: PartDChoice | null) => void;
  startTest: (paperHash: string, questionId: string | undefined, startIndex?: number) => void;
  restartTest: (paperHash: string, firstQuestionId: string | undefined, startIndex?: number, uid?: string) => void;
  resumeOverlay: (questionId: string | undefined) => void;
  exitOverlay: () => void;
  goToQuestion: (index: number, questionId: string | undefined) => void;
  selectOption: (questionId: string, option: OptionIndex) => void;
  clearResponse: (questionId: string) => void;
  markAndAdvance: (
    questionId: string,
    nextIndex: number,
    nextQuestionId: string | undefined,
  ) => void;
  saveAndAdvance: (
    questionId: string,
    nextIndex: number,
    nextQuestionId: string | undefined,
  ) => void;
  addQuestionSeconds: (questionId: string, deltaSec: number) => void;
  getQuestionSeconds: (questionId: string) => number;
  subscribeQuestionSeconds: (listener: () => void) => () => void;
  flushPendingQuestionSeconds: () => AttemptResponses;
  setSubmitting: (submitting: boolean) => void;
  resetAttempt: () => void;
};

export type SnapshotRevisionMeta = {
  clientAttemptUid: string;
  revision: number;
  actionRevision: number;
  startedAt: number | null;
};

const TIMER_FLUSH_INTERVAL_MS = 15_000;
const MAX_QUESTION_SECONDS = 86_400;

const safeLocalStorage = {
  getItem(name: string): string | null {
    try {
      return typeof window === 'undefined' ? null : window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem(name: string, value: string): boolean {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(name, value);
      return true;
    } catch {
      return false;
    }
  },
  removeItem(name: string): void {
    try {
      if (typeof window !== 'undefined') window.localStorage.removeItem(name);
    } catch {
      // Ignore storage removal errors.
    }
  },
};

// Only allow persisted fields across the storage boundary. In particular, never
// merge saved actions or transient submission flags into the live store.
const counter = z.int().nonnegative();
const snapshotSchema = z.object({
  version: z.literal(0).optional(),
  state: z.object({
    clientAttemptUid: z.uuid(),
    revision: counter.default(0),
    actionRevision: counter.optional(),
    stage: z.enum(['blueprint', 'runner']),
    lang: z.enum(['en', 'hi']),
    partD: z.enum(['hindi', 'english']).nullable(),
    currentIndex: counter,
    responses: z.record(z.uuid(), z.object({
      sel: z.literal([0, 1, 2, 3]).nullable(),
      t: counter.max(86400),
      m: z.boolean(),
    })),
    visited: z.record(z.uuid(), z.boolean()),
    startedAt: z.int().positive().refine((time) => time <= Date.now()).nullable(),
    paperHash: z.string().min(1).nullable(),
  }).refine(({ stage, startedAt, paperHash }) =>
    startedAt === null ? stage === 'blueprint' && paperHash === null : paperHash !== null),
});

function readStoredAttemptState(name: string): CbtPersistedData | null {
  return parseSnapshot(safeLocalStorage.getItem(name));
}

export function parseSnapshot(raw: string | null): CbtPersistedData | null {
  if (!raw) return null;
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const { state } = parsed.data;
    return { ...state, actionRevision: state.actionRevision ?? state.revision };
  } catch {
    return null;
  }
}

export function writeAttemptStorageWithStatus(
  name: string,
  value: string,
  incomingMeta?: SnapshotRevisionMeta,
): 'written' | 'skipped' | 'error' {
  if (!name.startsWith('omt:attempt:')) {
    return safeLocalStorage.setItem(name, value) ? 'written' : 'error';
  }
  const existing = readStoredAttemptState(name);
  if (existing) {
    const incoming = incomingMeta ?? parseSnapshot(value);
    if (!incoming) return 'skipped';
    if (existing.clientAttemptUid !== incoming.clientAttemptUid) {
      if (existing.startedAt !== null && incoming.startedAt === null) return 'skipped';
    } else if (
      incoming.actionRevision < existing.actionRevision ||
      (incoming.actionRevision === existing.actionRevision && incoming.revision < existing.revision)
    ) {
      return 'skipped';
    }
  }
  return safeLocalStorage.setItem(name, value) ? 'written' : 'error';
}

export function writeAttemptStorageIfNewer(name: string, value: string): boolean {
  return writeAttemptStorageWithStatus(name, value) !== 'error';
}

function generateAttemptUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000000';
}

function initialPersistedState(): CbtPersistedData {
  return {
    clientAttemptUid: generateAttemptUid(),
    revision: 0,
    actionRevision: 0,
    stage: 'blueprint',
    lang: 'en',
    partD: null,
    currentIndex: 0,
    responses: {},
    visited: {},
    startedAt: null,
    paperHash: null,
  };
}

export function attemptStorageKey(testSlug: string): string {
  return `omt:attempt:${testSlug}`;
}

export function clearAttemptStorage(testSlug: string): void {
  safeLocalStorage.removeItem(attemptStorageKey(testSlug));
}

export function resultStorageKey(testSlug: string): string {
  return `omt:result:${testSlug}`;
}

export const UNSYNCED_ATTEMPT_KEY = 'omt:unsynced';

// A fully graded paper can exceed the remaining localStorage quota. Keep the
// latest result available during client navigation even in a storage-denied tab.
const transient = new Map<string, string>();
function keepLocal(key: string, raw: string) {
  if (safeLocalStorage.setItem(key, raw)) transient.delete(key);
  else transient.set(key, raw);
}

function readLocal(key: string) {
  return transient.get(key) ?? safeLocalStorage.getItem(key);
}

export function saveResultToStorage(
  testSlug: string,
  result: GradeResponse | SubmitAttemptResponse,
): void {
  const payload: StoredResultPayload = { ...result, savedAt: new Date().toISOString() };
  keepLocal(resultStorageKey(testSlug), JSON.stringify(payload));
}

export function parseStoredResult(
  raw: string | null,
  testSlug: string,
): StoredResultPayload | null {
  if (!raw) return null;
  try {
    const result: StoredResultPayload = JSON.parse(raw);
    if (
      result.testSlug !== testSlug ||
      !Number.isFinite(result.score) ||
      !Array.isArray(result.solutions) ||
      !Array.isArray(result.chapters)
    ) {
      return null;
    }
    return result;
  } catch {
    return null;
  }
}

export function loadResultFromStorage(testSlug: string): StoredResultPayload | null {
  return parseStoredResult(readLocal(resultStorageKey(testSlug)), testSlug);
}

export function saveUnsyncedAttempt(attempt: UnsyncedAttempt): void {
  const previous = readPending(UNSYNCED_ATTEMPT_KEY);
  if (previous && previous.testSlug !== attempt.testSlug) {
    keepLocal(pendingKey(previous.testSlug), JSON.stringify(previous));
  }
  const raw = JSON.stringify(attempt);
  keepLocal(pendingKey(attempt.testSlug), raw);
  keepLocal(UNSYNCED_ATTEMPT_KEY, raw);
}

const pendingKey = (slug: string) => `${UNSYNCED_ATTEMPT_KEY}:${slug}`;

const pendingSchema = z.object({
  testSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  clientAttemptUid: z.uuid(),
  lang: z.enum(['en', 'hi']),
  partD: z.enum(['hindi', 'english']).nullable(),
  timeTakenSec: counter.max(86400),
  submittedAt: z.iso.datetime({ offset: true }),
  responses: z.record(z.uuid(), z.object({
    sel: z.literal([0, 1, 2, 3]).nullable(), t: counter.max(86400), m: z.boolean(),
  })),
});

function readPending(key: string): UnsyncedAttempt | null {
  const raw = readLocal(key);
  if (!raw) return null;
  try {
    return pendingSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function loadUnsyncedAttempt(slug: string): UnsyncedAttempt | null {
  const latest = readPending(UNSYNCED_ATTEMPT_KEY);
  if (latest?.testSlug === slug) return latest;
  const saved = readPending(pendingKey(slug));
  return saved?.testSlug === slug ? saved : null;
}

export function clearUnsyncedAttempt(attempt: UnsyncedAttempt): void {
  for (const key of [UNSYNCED_ATTEMPT_KEY, pendingKey(attempt.testSlug)]) {
    if (readPending(key)?.clientAttemptUid !== attempt.clientAttemptUid) continue;
    transient.delete(key);
    safeLocalStorage.removeItem(key);
  }
}

const storeCache = new Map<string, StoreApi<CbtStoreState>>();

export function getCbtStore(testSlug: string): StoreApi<CbtStoreState> {
  const existing = storeCache.get(testSlug);
  if (existing) return existing;

  const storageKey = attemptStorageKey(testSlug);
  let storeRef: StoreApi<CbtStoreState> | null = null;
  let suppressPersist = false;
  const pendingQuestionSeconds = new Map<string, number>();
  const timerListeners = new Set<() => void>();
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let lastPersistedAt = Date.now();

  const notifyTimerListeners = () => {
    for (const listener of timerListeners) {
      listener();
    }
  };

  const clearFlushTimer = () => {
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
  };

  const clearPendingQuestionSeconds = () => {
    clearFlushTimer();
    if (pendingQuestionSeconds.size > 0) {
      pendingQuestionSeconds.clear();
    }
  };

  const consumePendingIntoResponses = (responses: AttemptResponses): AttemptResponses => {
    clearFlushTimer();
    if (pendingQuestionSeconds.size === 0) return responses;
    const merged: AttemptResponses = { ...responses };
    for (const [qId, delta] of pendingQuestionSeconds) {
      if (delta <= 0) continue;
      const prev = merged[qId];
      merged[qId] = {
        sel: prev?.sel ?? null,
        t: Math.min(MAX_QUESTION_SECONDS, (prev?.t ?? 0) + delta),
        m: prev?.m ?? false,
      };
    }
    pendingQuestionSeconds.clear();
    return merged;
  };

  const storeStorage = {
    getItem: (name: string) => {
      const state = readStoredAttemptState(name);
      return state ? JSON.stringify({ state, version: 0 }) : null;
    },
    setItem: (name: string, value: string) => {
      if (suppressPersist) return;
      const current = storeRef?.getState();
      const incomingMeta: SnapshotRevisionMeta | undefined = current
        ? {
            clientAttemptUid: current.clientAttemptUid,
            revision: current.revision,
            actionRevision: current.actionRevision,
            startedAt: current.startedAt,
          }
        : undefined;
      const status = writeAttemptStorageWithStatus(name, value, incomingMeta);
      if (status === 'written') {
        lastPersistedAt = Date.now();
      }
      if (!storeRef) return;
      if (status === 'error') {
        if (storeRef.getState().saveStatus !== 'error') {
          suppressPersist = true;
          try {
            storeRef.setState({ saveStatus: 'error' });
          } finally {
            suppressPersist = false;
          }
        }
      } else if (status === 'written' && storeRef.getState().saveStatus !== 'saved') {
        suppressPersist = true;
        try {
          storeRef.setState({ saveStatus: 'saved' });
        } finally {
          suppressPersist = false;
        }
      }
    },
    removeItem: (name: string) => safeLocalStorage.removeItem(name),
  };

  const flushPendingNow = (): AttemptResponses => {
    clearFlushTimer();
    if (!storeRef) return {};
    if (pendingQuestionSeconds.size === 0) {
      return storeRef.getState().responses;
    }
    storeRef.setState((state) => {
      const merged = consumePendingIntoResponses(state.responses);
      if (merged === state.responses) return state;
      return {
        revision: state.revision + 1,
        responses: merged,
      };
    });
    return storeRef.getState().responses;
  };

  const schedulePendingFlush = () => {
    const now = Date.now();
    const elapsed = now - lastPersistedAt;
    if (elapsed >= TIMER_FLUSH_INTERVAL_MS) {
      flushPendingNow();
      return;
    }
    if (flushTimer !== null) return;
    const delay = Math.max(1, TIMER_FLUSH_INTERVAL_MS - elapsed);
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushPendingNow();
    }, delay);
    if (typeof flushTimer === 'object' && flushTimer !== null && 'unref' in flushTimer && typeof flushTimer.unref === 'function') {
      flushTimer.unref();
    }
  };

  const store = createStore<CbtStoreState>()(
    persist(
      (set, get) => ({
        ...initialPersistedState(),
        submitting: false,
        saveStatus: 'saved',

        setLang: (lang) =>
          set((state) => {
            const nextResponses = consumePendingIntoResponses(state.responses);
            return {
              lang,
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              ...(nextResponses !== state.responses ? { responses: nextResponses } : {}),
            };
          }),

        setPartD: (partD) =>
          set((state) => {
            const nextResponses = consumePendingIntoResponses(state.responses);
            return {
              partD,
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              ...(nextResponses !== state.responses ? { responses: nextResponses } : {}),
            };
          }),

        startTest: (paperHash, questionId, startIndex = 0) => {
          let resetTimers = false;
          set((state) => {
            const stored = readStoredAttemptState(storageKey);
            const hasStoredActiveAttempt =
              stored !== null && stored.startedAt != null && stored.paperHash === paperHash;
            const storedActionRev = stored?.actionRevision ?? 0;
            const shouldAdoptStored =
              hasStoredActiveAttempt &&
              (state.startedAt === null ||
                stored.clientAttemptUid !== state.clientAttemptUid ||
                storedActionRev > state.actionRevision);

            if (shouldAdoptStored && stored) {
              clearPendingQuestionSeconds();
              resetTimers = true;
              const adoptedResponses = stored.responses ?? {};
              const adoptedVisited = { ...(stored.visited ?? {}) };
              if (questionId) adoptedVisited[questionId] = true;
              const resolvedIndex =
                state.startedAt === null &&
                startIndex === 0 &&
                typeof stored.currentIndex === 'number'
                  ? stored.currentIndex
                  : startIndex;
              return {
                clientAttemptUid:
                  typeof stored.clientAttemptUid === 'string' && stored.clientAttemptUid
                    ? stored.clientAttemptUid
                    : state.clientAttemptUid,
                revision: Math.max(state.revision, stored.revision ?? 0) + 1,
                actionRevision: Math.max(state.actionRevision, storedActionRev) + 1,
                stage: 'runner',
                lang: stored.lang ?? state.lang,
                partD: stored.partD ?? state.partD,
                currentIndex: resolvedIndex,
                responses: adoptedResponses,
                visited: adoptedVisited,
                startedAt: stored.startedAt ?? Date.now(),
                paperHash,
                submitting: false,
              };
            }

            const isFresh = state.startedAt === null || state.paperHash !== paperHash;
            const visited = isFresh ? {} : { ...state.visited };
            if (questionId) visited[questionId] = true;

            if (isFresh) {
              clearPendingQuestionSeconds();
              resetTimers = true;
              return {
                clientAttemptUid: generateAttemptUid(),
                revision: state.revision + 1,
                actionRevision: state.actionRevision + 1,
                stage: 'runner',
                currentIndex: startIndex,
                responses: {},
                visited,
                startedAt: Date.now(),
                paperHash,
                submitting: false,
              };
            }

            const nextResponses = consumePendingIntoResponses(state.responses);
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              stage: 'runner',
              currentIndex: startIndex,
              visited,
              ...(nextResponses !== state.responses ? { responses: nextResponses } : {}),
            };
          });
          if (resetTimers) notifyTimerListeners();
        },

        restartTest: (paperHash, firstQuestionId, startIndex = 0, uid) => {
          clearPendingQuestionSeconds();
          set((state) => ({
            ...initialPersistedState(),
            revision: state.revision + 1,
            actionRevision: state.actionRevision + 1,
            lang: state.lang,
            partD: state.partD,
            clientAttemptUid: uid ?? generateAttemptUid(),
            stage: 'runner',
            currentIndex: startIndex,
            visited: firstQuestionId ? { [firstQuestionId]: true } : {},
            startedAt: Date.now(),
            paperHash,
            submitting: false,
            saveStatus: 'saved',
          }));
          notifyTimerListeners();
        },

        resumeOverlay: (questionId) =>
          set((state) => {
            const nextResponses = consumePendingIntoResponses(state.responses);
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              stage: 'runner',
              visited: questionId ? { ...state.visited, [questionId]: true } : state.visited,
              ...(nextResponses !== state.responses ? { responses: nextResponses } : {}),
            };
          }),

        exitOverlay: () =>
          set((state) => {
            const nextResponses = consumePendingIntoResponses(state.responses);
            return {
              stage: 'blueprint',
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              ...(nextResponses !== state.responses ? { responses: nextResponses } : {}),
            };
          }),

        goToQuestion: (index, questionId) =>
          set((state) => {
            const nextResponses = consumePendingIntoResponses(state.responses);
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              currentIndex: index,
              visited: questionId ? { ...state.visited, [questionId]: true } : state.visited,
              ...(nextResponses !== state.responses ? { responses: nextResponses } : {}),
            };
          }),

        selectOption: (questionId, option) =>
          set((state) => {
            const baseResponses = consumePendingIntoResponses(state.responses);
            const prev = baseResponses[questionId];
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              visited: { ...state.visited, [questionId]: true },
              responses: {
                ...baseResponses,
                [questionId]: { sel: option, t: prev?.t ?? 0, m: prev?.m ?? false },
              },
            };
          }),

        clearResponse: (questionId) =>
          set((state) => {
            const baseResponses = consumePendingIntoResponses(state.responses);
            const prev = baseResponses[questionId];
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              visited: { ...state.visited, [questionId]: true },
              responses: {
                ...baseResponses,
                [questionId]: { sel: null, t: prev?.t ?? 0, m: false },
              },
            };
          }),

        markAndAdvance: (questionId, nextIndex, nextQuestionId) =>
          set((state) => {
            const baseResponses = consumePendingIntoResponses(state.responses);
            const prev = baseResponses[questionId];
            const nextVisited = { ...state.visited, [questionId]: true };
            if (nextQuestionId) nextVisited[nextQuestionId] = true;
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              currentIndex: nextIndex,
              visited: nextVisited,
              responses: {
                ...baseResponses,
                [questionId]: { sel: prev?.sel ?? null, t: prev?.t ?? 0, m: true },
              },
            };
          }),

        saveAndAdvance: (questionId, nextIndex, nextQuestionId) =>
          set((state) => {
            const baseResponses = consumePendingIntoResponses(state.responses);
            const prev = baseResponses[questionId];
            const nextVisited = { ...state.visited, [questionId]: true };
            if (nextQuestionId) nextVisited[nextQuestionId] = true;
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              currentIndex: nextIndex,
              visited: nextVisited,
              responses: {
                ...baseResponses,
                [questionId]: { sel: prev?.sel ?? null, t: prev?.t ?? 0, m: false },
              },
            };
          }),

        addQuestionSeconds: (questionId, deltaSec) => {
          const clampedDelta = Math.max(0, Math.min(30, Math.round(deltaSec)));
          if (clampedDelta <= 0) return;
          pendingQuestionSeconds.set(
            questionId,
            (pendingQuestionSeconds.get(questionId) ?? 0) + clampedDelta,
          );
          notifyTimerListeners();
          schedulePendingFlush();
        },

        getQuestionSeconds: (questionId) =>
          Math.min(
            MAX_QUESTION_SECONDS,
            (get().responses[questionId]?.t ?? 0) + (pendingQuestionSeconds.get(questionId) ?? 0),
          ),

        subscribeQuestionSeconds: (listener) => {
          timerListeners.add(listener);
          return () => {
            timerListeners.delete(listener);
          };
        },

        flushPendingQuestionSeconds: () => flushPendingNow(),

        setSubmitting: (submitting) => set({ submitting }),

        resetAttempt: () => {
          clearPendingQuestionSeconds();
          safeLocalStorage.removeItem(storageKey);
          set((state) => ({
            ...initialPersistedState(),
            lang: state.lang,
            partD: state.partD,
            submitting: false,
            saveStatus: 'saved',
          }));
          notifyTimerListeners();
        },
      }),
      {
        name: storageKey,
        storage: createJSONStorage(() => storeStorage),
        onRehydrateStorage: () => () => {
          notifyTimerListeners();
        },
        partialize: (state): CbtPersistedData => ({
          clientAttemptUid: state.clientAttemptUid,
          revision: state.revision,
          actionRevision: state.actionRevision,
          stage: state.stage,
          lang: state.lang,
          partD: state.partD,
          currentIndex: state.currentIndex,
          responses: state.responses,
          visited: state.visited,
          startedAt: state.startedAt,
          paperHash: state.paperHash,
        }),
      },
    ),
  );
  storeRef = store;

  if (typeof window !== 'undefined') {
    const syncFromRaw = (raw: string | null) => {
      const current = store.getState();
      if (raw === null) {
        if (current.startedAt !== null && !current.submitting) {
          clearPendingQuestionSeconds();
          suppressPersist = true;
          try {
            store.setState({
              ...initialPersistedState(),
              lang: current.lang,
              partD: current.partD,
              submitting: false,
              saveStatus: 'saved',
            });
          } finally {
            suppressPersist = false;
          }
          notifyTimerListeners();
        }
        return;
      }
      const incoming = parseSnapshot(raw);
      if (!incoming) return;
      if (pendingQuestionSeconds.size > 0) {
        flushPendingNow();
      }
      const latest = store.getState();
      if (
        (incoming.clientAttemptUid !== latest.clientAttemptUid &&
          (incoming.startedAt !== null || latest.startedAt !== null)) ||
        incoming.actionRevision > latest.actionRevision ||
        (incoming.actionRevision === latest.actionRevision && incoming.revision > latest.revision)
      ) {
        void store.persist.rehydrate();
      }
    };

    window.addEventListener('storage', (event) => {
      if (event.key !== storageKey) return;
      syncFromRaw(event.newValue);
    });

    const syncOnReturn = () => {
      // A denied read or an unsuccessful save is not a cross-tab deletion.
      if (store.getState().saveStatus === 'error') return;
      try {
        syncFromRaw(window.localStorage.getItem(storageKey));
      } catch {
        // Continue the attempt in memory when storage access is denied.
      }
    };
    window.addEventListener('focus', syncOnReturn);
    window.addEventListener('pagehide', () => {
      flushPendingNow();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        syncOnReturn();
      } else if (document.visibilityState === 'hidden') {
        flushPendingNow();
      }
    });
  }

  storeCache.set(testSlug, store);
  return store;
}
