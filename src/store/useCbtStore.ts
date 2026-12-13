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

export type CbtPersistedData = {
  clientAttemptUid: string;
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
  setItem(name: string, value: string): void {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(name, value);
    } catch {
      // Ignore storage quota or private-mode errors.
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

function generateAttemptUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000000';
}

function initialPersistedState(): CbtPersistedData {
  return {
    clientAttemptUid: generateAttemptUid(),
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

  const store = createStore<CbtStoreState>()(
    persist(
      (set) => ({
        ...initialPersistedState(),
        submitting: false,

        setLang: (lang) => set({ lang }),

        setPartD: (partD) => set({ partD }),

        startTest: (paperHash, questionId, startIndex = 0) =>
          set((state) => {
            const isFresh = state.startedAt === null || state.paperHash !== paperHash;
            const visited = isFresh ? {} : { ...state.visited };
            if (questionId) visited[questionId] = true;

            if (isFresh) {
              return {
                clientAttemptUid: generateAttemptUid(),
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
              stage: 'runner',
              currentIndex: startIndex,
              visited,
            };
          }),

        restartTest: (paperHash, firstQuestionId, startIndex = 0) =>
          set((state) => ({
            ...initialPersistedState(),
            lang: state.lang,
            partD: state.partD,
            clientAttemptUid: generateAttemptUid(),
            stage: 'runner',
            currentIndex: startIndex,
            visited: firstQuestionId ? { [firstQuestionId]: true } : {},
            startedAt: Date.now(),
            paperHash,
            submitting: false,
          })),

        resumeOverlay: (questionId) =>
          set((state) => ({
            stage: 'runner',
            visited: questionId ? { ...state.visited, [questionId]: true } : state.visited,
          })),

        exitOverlay: () => set({ stage: 'blueprint' }),

        goToQuestion: (index, questionId) =>
          set((state) => ({
            currentIndex: index,
            visited: questionId ? { ...state.visited, [questionId]: true } : state.visited,
          })),

        selectOption: (questionId, option) =>
          set((state) => {
            const prev = state.responses[questionId];
            return {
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
          safeLocalStorage.removeItem(attemptStorageKey(testSlug));
          set((state) => ({
            ...initialPersistedState(),
            lang: state.lang,
            partD: state.partD,
            submitting: false,
          }));
        },
      }),
      {
        name: attemptStorageKey(testSlug),
        storage: createJSONStorage(() => safeLocalStorage),
        partialize: (state): CbtPersistedData => ({
          clientAttemptUid: state.clientAttemptUid,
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

  storeCache.set(testSlug, store);
  return store;
}
