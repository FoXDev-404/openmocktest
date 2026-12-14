'use client';

import { createStore, type StoreApi } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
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
  restartTest: (paperHash: string, firstQuestionId: string | undefined, startIndex?: number) => void;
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
  setSubmitting: (submitting: boolean) => void;
  resetAttempt: () => void;
};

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

function readStoredAttemptState(name: string): Partial<CbtPersistedData> | null {
  const raw = safeLocalStorage.getItem(name);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { state?: Partial<CbtPersistedData> };
    return parsed.state ?? null;
  } catch {
    return null;
  }
}

function getActionRevision(state: Partial<CbtPersistedData> | undefined): number {
  if (!state) return 0;
  if (typeof state.actionRevision === 'number') return state.actionRevision;
  return typeof state.revision === 'number' ? state.revision : 0;
}

export function writeAttemptStorageWithStatus(
  name: string,
  value: string,
): 'written' | 'skipped' | 'error' {
  if (!name.startsWith('omt:attempt:')) {
    return safeLocalStorage.setItem(name, value) ? 'written' : 'error';
  }
  const existingRaw = safeLocalStorage.getItem(name);
  if (existingRaw) {
    try {
      const existing = JSON.parse(existingRaw) as {
        state?: Partial<CbtPersistedData>;
      };
      const incoming = JSON.parse(value) as {
        state?: Partial<CbtPersistedData>;
      };
      const existingUid = existing.state?.clientAttemptUid;
      const incomingUid = incoming.state?.clientAttemptUid;
      const existingRev = typeof existing.state?.revision === 'number' ? existing.state.revision : 0;
      const incomingRev = typeof incoming.state?.revision === 'number' ? incoming.state.revision : 0;
      const existingActionRev = getActionRevision(existing.state);
      const incomingActionRev = getActionRevision(incoming.state);

      if (
        existingUid &&
        incomingUid &&
        existingUid !== incomingUid &&
        existing.state?.startedAt != null &&
        incoming.state?.startedAt == null
      ) {
        return 'skipped';
      }

      if (existingUid && incomingUid && existingUid === incomingUid) {
        if (incomingActionRev < existingActionRev) {
          return 'skipped';
        }
        if (incomingActionRev === existingActionRev && incomingRev < existingRev) {
          return 'skipped';
        }
      }
    } catch {
      // Malformed stored payload can be replaced cleanly.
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

export function saveResultToStorage(
  testSlug: string,
  result: GradeResponse | SubmitAttemptResponse,
): void {
  const payload: StoredResultPayload = { ...result, savedAt: new Date().toISOString() };
  safeLocalStorage.setItem(resultStorageKey(testSlug), JSON.stringify(payload));
}

export function loadResultFromStorage(testSlug: string): StoredResultPayload | null {
  const raw = safeLocalStorage.getItem(resultStorageKey(testSlug));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredResultPayload;
  } catch {
    return null;
  }
}

export function saveUnsyncedAttempt(attempt: UnsyncedAttempt): void {
  safeLocalStorage.setItem(UNSYNCED_ATTEMPT_KEY, JSON.stringify(attempt));
}

export function loadUnsyncedAttempt(): UnsyncedAttempt | null {
  const raw = safeLocalStorage.getItem(UNSYNCED_ATTEMPT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<UnsyncedAttempt>;
    if (
      typeof parsed.testSlug !== 'string' ||
      typeof parsed.clientAttemptUid !== 'string' ||
      typeof parsed.submittedAt !== 'string' ||
      typeof parsed.timeTakenSec !== 'number' ||
      typeof parsed.responses !== 'object' ||
      parsed.responses === null
    ) {
      return null;
    }
    return parsed as UnsyncedAttempt;
  } catch {
    return null;
  }
}

export function clearUnsyncedAttempt(): void {
  safeLocalStorage.removeItem(UNSYNCED_ATTEMPT_KEY);
}

const storeCache = new Map<string, StoreApi<CbtStoreState>>();

export function getCbtStore(testSlug: string): StoreApi<CbtStoreState> {
  const existing = storeCache.get(testSlug);
  if (existing) return existing;

  const storageKey = attemptStorageKey(testSlug);
  let storeRef: StoreApi<CbtStoreState> | null = null;
  let suppressPersist = false;

  const storeStorage = {
    getItem: (name: string) => safeLocalStorage.getItem(name),
    setItem: (name: string, value: string) => {
      if (suppressPersist) return;
      const status = writeAttemptStorageWithStatus(name, value);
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

  const store = createStore<CbtStoreState>()(
    persist(
      (set) => ({
        ...initialPersistedState(),
        submitting: false,
        saveStatus: 'saved',

        setLang: (lang) =>
          set((state) => ({
            lang,
            revision: state.revision + 1,
            actionRevision: state.actionRevision + 1,
          })),

        setPartD: (partD) =>
          set((state) => ({
            partD,
            revision: state.revision + 1,
            actionRevision: state.actionRevision + 1,
          })),

        startTest: (paperHash, questionId, startIndex = 0) =>
          set((state) => {
            const stored = readStoredAttemptState(storageKey);
            const hasStoredActiveAttempt =
              stored !== null && stored.startedAt != null && stored.paperHash === paperHash;
            const storedActionRev = getActionRevision(stored ?? undefined);
            const shouldAdoptStored =
              hasStoredActiveAttempt &&
              (state.startedAt === null ||
                stored.clientAttemptUid !== state.clientAttemptUid ||
                storedActionRev > state.actionRevision);

            if (shouldAdoptStored && stored) {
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

            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              stage: 'runner',
              currentIndex: startIndex,
              visited,
            };
          }),

        restartTest: (paperHash, firstQuestionId, startIndex = 0) =>
          set((state) => ({
            ...initialPersistedState(),
            revision: state.revision + 1,
            actionRevision: state.actionRevision + 1,
            lang: state.lang,
            partD: state.partD,
            clientAttemptUid: generateAttemptUid(),
            stage: 'runner',
            currentIndex: startIndex,
            visited: firstQuestionId ? { [firstQuestionId]: true } : {},
            startedAt: Date.now(),
            paperHash,
            submitting: false,
            saveStatus: 'saved',
          })),

        resumeOverlay: (questionId) =>
          set((state) => ({
            revision: state.revision + 1,
            actionRevision: state.actionRevision + 1,
            stage: 'runner',
            visited: questionId ? { ...state.visited, [questionId]: true } : state.visited,
          })),

        exitOverlay: () =>
          set((state) => ({
            stage: 'blueprint',
            revision: state.revision + 1,
            actionRevision: state.actionRevision + 1,
          })),

        goToQuestion: (index, questionId) =>
          set((state) => ({
            revision: state.revision + 1,
            actionRevision: state.actionRevision + 1,
            currentIndex: index,
            visited: questionId ? { ...state.visited, [questionId]: true } : state.visited,
          })),

        selectOption: (questionId, option) =>
          set((state) => {
            const prev = state.responses[questionId];
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              visited: { ...state.visited, [questionId]: true },
              responses: {
                ...state.responses,
                [questionId]: { sel: option, t: prev?.t ?? 0, m: prev?.m ?? false },
              },
            };
          }),

        clearResponse: (questionId) =>
          set((state) => {
            const prev = state.responses[questionId];
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              visited: { ...state.visited, [questionId]: true },
              responses: {
                ...state.responses,
                [questionId]: { sel: null, t: prev?.t ?? 0, m: false },
              },
            };
          }),

        markAndAdvance: (questionId, nextIndex, nextQuestionId) =>
          set((state) => {
            const prev = state.responses[questionId];
            const nextVisited = { ...state.visited, [questionId]: true };
            if (nextQuestionId) nextVisited[nextQuestionId] = true;
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              currentIndex: nextIndex,
              visited: nextVisited,
              responses: {
                ...state.responses,
                [questionId]: { sel: prev?.sel ?? null, t: prev?.t ?? 0, m: true },
              },
            };
          }),

        saveAndAdvance: (questionId, nextIndex, nextQuestionId) =>
          set((state) => {
            const prev = state.responses[questionId];
            const nextVisited = { ...state.visited, [questionId]: true };
            if (nextQuestionId) nextVisited[nextQuestionId] = true;
            return {
              revision: state.revision + 1,
              actionRevision: state.actionRevision + 1,
              currentIndex: nextIndex,
              visited: nextVisited,
              responses: {
                ...state.responses,
                [questionId]: { sel: prev?.sel ?? null, t: prev?.t ?? 0, m: false },
              },
            };
          }),

        addQuestionSeconds: (questionId, deltaSec) =>
          set((state) => {
            const clampedDelta = Math.max(0, Math.min(30, Math.round(deltaSec)));
            if (clampedDelta <= 0) return state;
            const prev = state.responses[questionId];
            return {
              revision: state.revision + 1,
              responses: {
                ...state.responses,
                [questionId]: {
                  sel: prev?.sel ?? null,
                  t: (prev?.t ?? 0) + clampedDelta,
                  m: prev?.m ?? false,
                },
              },
            };
          }),

        setSubmitting: (submitting) => set({ submitting }),

        resetAttempt: () => {
          safeLocalStorage.removeItem(storageKey);
          set((state) => ({
            ...initialPersistedState(),
            lang: state.lang,
            partD: state.partD,
            submitting: false,
            saveStatus: 'saved',
          }));
        },
      }),
      {
        name: storageKey,
        storage: createJSONStorage(() => storeStorage),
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
      if (!raw) {
        if (current.startedAt !== null && !current.submitting) {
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
        }
        return;
      }
      try {
        const incoming = JSON.parse(raw) as { state?: Partial<CbtPersistedData> };
        const incomingUid = incoming.state?.clientAttemptUid;
        const incomingActionRev = getActionRevision(incoming.state);
        const currentActionRev = getActionRevision(current);
        const incomingRev = typeof incoming.state?.revision === 'number' ? incoming.state.revision : 0;
        if (
          (incomingUid !== current.clientAttemptUid &&
            (incoming.state?.startedAt != null || current.startedAt != null)) ||
          incomingActionRev > currentActionRev ||
          (incomingActionRev === currentActionRev && incomingRev > current.revision)
        ) {
          void store.persist.rehydrate();
        }
      } catch {
        // Ignore malformed external storage payloads.
      }
    };

    window.addEventListener('storage', (event) => {
      if (event.key !== storageKey) return;
      syncFromRaw(event.newValue);
    });

    window.addEventListener('focus', () => {
      syncFromRaw(safeLocalStorage.getItem(storageKey));
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        syncFromRaw(safeLocalStorage.getItem(storageKey));
      }
    });
  }

  storeCache.set(testSlug, store);
  return store;
}
