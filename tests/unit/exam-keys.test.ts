import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gradeAttempt, type GradingQuestion } from '@/lib/grading';
import { cleanQuestionTypography, formatTopicTitleEn } from '@/lib/question-prose';
import {
  attemptStorageKey,
  getCbtStore,
  writeAttemptStorageIfNewer,
  writeAttemptStorageWithStatus,
} from '@/store/useCbtStore';
import type { OptionIndex } from '@/types/domain';

type DatasetQuestion = {
  external_id: string;
  question_no: number;
  section_code: string;
  chapter_slug: string | null;
  part_d_variant: 'hindi' | 'english' | null;
  correct_index: OptionIndex;
  en: { question: string; options: string[]; explanation: string } | null;
  hi: { question: string; options: string[]; explanation: string } | null;
};

type DatasetPaper = {
  test_slug: string;
  marks_correct: number;
  marks_wrong: number;
  questions: DatasetQuestion[];
};

const PAPER_DIRS = [
  'data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean/papers/English',
  'data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean/papers/Hindi',
  'data/RRB-NTPC-UG-CBT1-CEN-06-2024-Clean/papers/English',
  'data/RRB-NTPC-UG-CBT1-CEN-06-2024-Clean/papers/Hindi',
] as const;

const loadedPaperCache = new Map<string, DatasetPaper>();

function loadPaper(relativePath: string): DatasetPaper {
  const cached = loadedPaperCache.get(relativePath);
  if (cached) return cached;
  const parsed = JSON.parse(readFileSync(join(process.cwd(), relativePath), 'utf8')) as DatasetPaper;
  loadedPaperCache.set(relativePath, parsed);
  return parsed;
}

describe('EXAM-01 answer key parity & scoring verification', () => {
  it('grades (-9) - (-56) ÷ (-14) + (-4) × 7 as +1.00 in both English and Hindi 16 Mar 2026 Shift 1', () => {
    const enPaper = loadPaper(
      'data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean/papers/English/rrb-ntpc-graduate-2026-03-16-shift-1-en.json',
    );
    const hiPaper = loadPaper(
      'data/RRB-NTPC-Graduate-CBT1-CEN-06-2025-Enriched-Clean/papers/Hindi/rrb-ntpc-graduate-2026-03-16-shift-1-hi.json',
    );

    const enQ1 = enPaper.questions[0];
    const hiQ1 = hiPaper.questions[0];
    if (!enQ1?.en || !hiQ1?.hi) throw new Error('Missing Q1 payload');
    expect(enQ1.en.options).toEqual(['-41', '-40', '-44', '-43']);
    expect(hiQ1.hi.options).toEqual(['-40', '-44', '-41', '-43']);
    expect(enQ1.correct_index).toBe(0);
    expect(hiQ1.correct_index).toBe(2);

    const gradeEn = gradeAttempt({
      questions: [
        {
          id: enQ1.external_id,
          correct_index: enQ1.correct_index,
          chapterId: null,
          section: enQ1.section_code,
          partDVariant: null,
        },
      ],
      responses: { [enQ1.external_id]: { sel: enQ1.en.options.indexOf('-41') } },
      marks: { correct: 1, wrong: 1 / 3 },
      chapters: [],
    });
    const gradeHi = gradeAttempt({
      questions: [
        {
          id: hiQ1.external_id,
          correct_index: hiQ1.correct_index,
          chapterId: null,
          section: hiQ1.section_code,
          partDVariant: null,
        },
      ],
      responses: { [hiQ1.external_id]: { sel: hiQ1.hi.options.indexOf('-41') } },
      marks: { correct: 1, wrong: 1 / 3 },
      chapters: [],
    });

    expect(gradeEn.score).toBe(1);
    expect(gradeHi.score).toBe(1);
  });

  it('verifies all 162 shift JSON papers (16,200 questions) & EN/HI shuffled option parity across 81 shift pairs', () => {
    const letters = ['A', 'B', 'C', 'D'] as const;
    let totalFiles = 0;
    let totalQuestions = 0;
    let checkedGradEn = 0;
    let checkedGradHi = 0;
    let checkedPairs = 0;

    for (const dir of PAPER_DIRS) {
      const files = readdirSync(join(process.cwd(), dir)).filter((f) => f.endsWith('.json'));
      const isGrad = dir.includes('Graduate');
      const isEnDir = dir.endsWith('English');
      for (const file of files) {
        totalFiles += 1;
        const paper = loadPaper(join(dir, file));
        for (const q of paper.questions) {
          totalQuestions += 1;
          expect(q.correct_index).toBeGreaterThanOrEqual(0);
          expect(q.correct_index).toBeLessThanOrEqual(3);
          const activeSide = q.en ?? q.hi;
          expect(activeSide?.options.length).toBe(4);
          expect(activeSide?.options.every((opt) => opt.trim().length > 0)).toBe(true);
          const expectedLetter = letters[q.correct_index];

          if (isGrad) {
            const enPrimary = (q.en?.explanation ?? '').split(/Why Other Options/i)[0] ?? '';
            const hiPrimary = (q.hi?.explanation ?? '').split(/अन्य विकल्प गलत क्यों/i)[0] ?? '';
            if (isEnDir && enPrimary) {
              const matches = [...enPrimary.matchAll(/\bOption\s+([A-D])\b/gi)];
              const last = matches.at(-1);
              expect(last?.[1]?.toUpperCase()).toBe(expectedLetter);
              checkedGradEn += 1;
            }
            if (!isEnDir && hiPrimary) {
              const matches = [...hiPrimary.matchAll(/विकल्प\s+([A-D])\b/gi)];
              const last = matches.at(-1);
              if (last) {
                expect(last[1]?.toUpperCase()).toBe(expectedLetter);
                checkedGradHi += 1;
              }
            }
          }
        }
      }
    }

    const pairDirs = [
      [PAPER_DIRS[0], PAPER_DIRS[1]],
      [PAPER_DIRS[2], PAPER_DIRS[3]],
    ] as const;
    for (const [enDir, hiDir] of pairDirs) {
      const files = readdirSync(join(process.cwd(), enDir)).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        const enPaper = loadPaper(join(enDir, file));
        const hiPaper = loadPaper(join(hiDir, file.replace(/-en\.json$/, '-hi.json')));
        expect(enPaper.questions.length).toBe(hiPaper.questions.length);
        for (let i = 0; i < enPaper.questions.length; i += 1) {
          const eq = enPaper.questions[i];
          const hq = hiPaper.questions[i];
          if (!eq?.en || !hq?.hi) continue;
          const norm = (opts: string[]) => opts.map((s) => s.replace(/,/g, '').trim());
          const eo = norm(eq.en.options);
          const ho = norm(hq.hi.options);
          if ([...eo].sort().join('\u0000') === [...ho].sort().join('\u0000')) {
            checkedPairs += 1;
            expect(eo[eq.correct_index]).toBe(ho[hq.correct_index]);
          }
        }
      }
    }

    expect(totalFiles).toBe(162);
    expect(totalQuestions).toBe(16200);
    expect(checkedGradEn).toBe(2400);
    expect(checkedGradHi).toBeGreaterThanOrEqual(2398);
    expect(checkedPairs).toBeGreaterThan(3500);
  }, 15_000);

  it('satisfies the exact +1 / -1/3 CBT scoring matrix for 100 questions', () => {
    const questions: GradingQuestion[] = Array.from({ length: 100 }, (_, i) => ({
      id: `q-${i}`,
      correct_index: 0,
      chapterId: null,
      section: 'A',
      partDVariant: null,
    }));

    const buildResponses = (right: number, wrong: number) => {
      const out: Record<string, { sel: number }> = {};
      for (let i = 0; i < right; i++) out[`q-${i}`] = { sel: 0 };
      for (let i = right; i < right + wrong; i++) out[`q-${i}`] = { sel: 1 };
      return out;
    };

    expect(
      gradeAttempt({ questions, responses: buildResponses(10, 6), marks: { correct: 1, wrong: 1 / 3 }, chapters: [] }).score,
    ).toBe(8);
    expect(
      gradeAttempt({ questions, responses: buildResponses(1, 0), marks: { correct: 1, wrong: 1 / 3 }, chapters: [] }).score,
    ).toBe(1);
    expect(
      gradeAttempt({ questions, responses: buildResponses(0, 3), marks: { correct: 1, wrong: 1 / 3 }, chapters: [] }).score,
    ).toBe(-1);
    expect(
      gradeAttempt({ questions, responses: buildResponses(0, 0), marks: { correct: 1, wrong: 1 / 3 }, chapters: [] }).score,
    ).toBe(0);
  });
});

describe('Typography, topic casing, and multi-tab revision guard', () => {
  const q1 = crypto.randomUUID();
  const q6 = crypto.randomUUID();
  const activeUid = crypto.randomUUID();
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('cleans Cl2और spacing without breaking AI4भारत', () => {
    expect(cleanQuestionTypography('Cl2और Cl⁻ आयन बनाते हैं')).toBe('Cl₂ और Cl⁻ आयन बनाते हैं');
    expect(cleanQuestionTypography('AI4भारत परियोजना का उपयोग')).toBe('AI4भारत परियोजना का उपयोग');
  });

  it('normalizes acronyms in English topic titles', () => {
    expect(formatTopicTitleEn('mensuration 2d')).toBe('Mensuration 2D');
    expect(formatTopicTitleEn('lcm and hcf')).toBe('LCM and HCF');
    expect(formatTopicTitleEn('budget and fdi')).toBe('Budget and FDI');
  });

  it('prevents older-revision localStorage snapshots from overwriting newer saved answers (EXAM-001)', () => {
    const storageMap = new Map<string, string>();
    const storageMock = {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storageMap.set(k, v);
      },
      removeItem: (k: string) => {
        storageMap.delete(k);
      },
    };
    vi.stubGlobal('window', {
      localStorage: storageMock,
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: vi.fn(),
    });

    const slug = 'test-revision-guard';
    const key = attemptStorageKey(slug);
    storageMock.removeItem(key);

    const store = getCbtStore(slug);
    store.getState().startTest('hash-1', q1, 0);
    store.getState().selectOption(q1, 1);
    store.getState().saveAndAdvance(q1, 5, q6);
    store.getState().selectOption(q6, 2);

    const latestRaw = storageMock.getItem(key);
    expect(latestRaw).toBeTruthy();
    if (!latestRaw) throw new Error('Expected persisted attempt');
    const latestParsed = JSON.parse(latestRaw) as {
      state: {
        clientAttemptUid: string;
        revision: number;
        actionRevision: number;
        responses: Record<string, { sel: number }>;
      };
      version: number;
    };
    expect(latestParsed.state.responses[q6]?.sel).toBe(2);

    // Simulate a stale background tab whose timer ticked higher revision, trying to overwrite newer actionRevision.
    const staleTimerPayload = JSON.stringify({
      state: {
        ...latestParsed.state,
        revision: latestParsed.state.revision + 25,
        actionRevision: Math.max(0, latestParsed.state.actionRevision - 1),
        responses: { [q1]: { sel: 1, t: 0, m: false } },
      },
      version: latestParsed.version,
    });
    expect(writeAttemptStorageWithStatus(key, staleTimerPayload)).toBe('skipped');
    writeAttemptStorageIfNewer(key, staleTimerPayload);

    const afterRaw = storageMock.getItem(key);
    expect(afterRaw).toBeTruthy();
    if (!afterRaw) throw new Error('Expected stored attempt after guard');
    const afterParsed = JSON.parse(afterRaw) as {
      state: { actionRevision: number; responses: Record<string, { sel: number }> };
    };
    expect(afterParsed.state.actionRevision).toBe(latestParsed.state.actionRevision);
    expect(afterParsed.state.responses[q6]?.sel).toBe(2);
    storageMock.removeItem(key);
  });

  it('adopts an existing active attempt on a second blueprint tab and reports storage write failures', () => {
    const storageMap = new Map<string, string>();
    let failWrites = false;
    const storageMock = {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (failWrites) throw new Error('QuotaExceededError');
        storageMap.set(k, v);
      },
      removeItem: (k: string) => {
        storageMap.delete(k);
      },
    };
    vi.stubGlobal('window', {
      localStorage: storageMock,
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: vi.fn(),
    });

    const slug = 'test-adopt-and-quota';
    const key = attemptStorageKey(slug);
    storageMock.removeItem(key);

    // Pre-seed active Tab 1 attempt in localStorage before Tab 2 store initializes
    storageMap.set(
      key,
      JSON.stringify({
        state: {
          clientAttemptUid: activeUid,
          revision: 4,
          actionRevision: 4,
          stage: 'runner',
          lang: 'en',
          partD: null,
          currentIndex: 5,
          responses: { [q6]: { sel: 2, t: 3, m: false } },
          visited: { [q1]: true, [q6]: true },
          startedAt: Date.now() - 10_000,
          paperHash: 'hash-adopt',
        },
        version: 0,
      }),
    );

    // An unstarted different-UID blueprint snapshot must never wipe the active attempt
    expect(
      writeAttemptStorageWithStatus(
        key,
        JSON.stringify({
          state: {
            clientAttemptUid: crypto.randomUUID(),
            revision: 1,
            actionRevision: 1,
            stage: 'blueprint',
            lang: 'en', partD: null, currentIndex: 0, responses: {}, visited: {},
            startedAt: null,
            paperHash: null,
          },
          version: 0,
        }),
      ),
    ).toBe('skipped');

    const store = getCbtStore(slug);
    store.getState().startTest('hash-adopt', q1, 0);
    expect(store.getState().clientAttemptUid).toBe(activeUid);
    expect(store.getState().responses[q6]?.sel).toBe(2);
    expect(store.getState().saveStatus).toBe('saved');

    // Storage write error sets saveStatus to 'error' without throwing or recursing
    failWrites = true;
    store.getState().selectOption(q6, 3);
    expect(store.getState().saveStatus).toBe('error');
    failWrites = false;
    storageMock.removeItem(key);
  });
});
