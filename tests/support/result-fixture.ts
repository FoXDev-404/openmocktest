import type { Page } from '@playwright/test';
import resultFixture from '../fixtures/result.json';
import type { StoredResultPayload } from '../../src/store/useCbtStore';
import type {
  ChapterStatus,
  OptionIndex,
  ChapterSummary,
  ExamPatternSection,
  PaperPayload,
  PublicQuestion,
} from '../../src/types/domain';

type FixtureChapter = {
  id: string;
  sec: 'A' | 'B' | 'C' | 'D';
  total: number;
  ytSec: number;
  ytLbl: string;
  en: string;
  hi: string;
  previewUrl: string;
};

type FixtureProfile = {
  timeSec: number;
  percentile: number;
  scores: Record<string, [number, number]>;
};

const RESULT_TEST_SLUG = 'ssc-gd-full-practice-set-1';

function buildChapterStatus(accuracy: number): ChapterStatus {
  if (accuracy >= 80) return 'strong';
  if (accuracy >= 65) return 'average';
  return 'needs_focus';
}

export function buildResultFixtureData(): {
  paper: PaperPayload;
  result: StoredResultPayload;
} {
  const { chapters, profiles } = resultFixture as unknown as {
    chapters: Record<'A' | 'B' | 'C' | 'D_hindi' | 'D_english', FixtureChapter[]>;
    profiles: { balanced: FixtureProfile };
  };

  const balanced = profiles.balanced;
  const activeChapters: FixtureChapter[] = [...chapters.A, ...chapters.B, ...chapters.C, ...chapters.D_hindi];

  const marksCorrect = 2;
  const marksWrong = 0.25;
  let rightTotal = 0;
  let wrongTotal = 0;
  let attemptedTotal = 0;
  let unattemptedTotal = 0;

  const chapterSummaries: ChapterSummary[] = activeChapters.map((ch) => {
    const pair = balanced.scores[ch.id] ?? [0, 0];
    const right = pair[0];
    const wrong = pair[1];
    const attempted = right + wrong;
    const unattempted = ch.total - attempted;
    const maxMarks = ch.total * marksCorrect;
    const netMarks = Number((right * marksCorrect - wrong * marksWrong).toFixed(2)) || 0;
    const accuracy = attempted > 0 ? Math.round((right * 10_000) / attempted) / 100 : 0;

    rightTotal += right;
    wrongTotal += wrong;
    attemptedTotal += attempted;
    unattemptedTotal += unattempted;

    return {
      chapterId: ch.id,
      chapterSlug: ch.id,
      nameEn: ch.en,
      nameHi: ch.hi,
      sectionCode: ch.sec,
      total: ch.total,
      attempted,
      right,
      wrong,
      unattempted,
      maxMarks,
      netMarks,
      accuracy,
      status: buildChapterStatus(accuracy),
    };
  });

  const score = Number((rightTotal * marksCorrect - wrongTotal * marksWrong).toFixed(2)) || 0;
  const totalQuestions = rightTotal + wrongTotal + unattemptedTotal;
  const totalMarks = totalQuestions * marksCorrect;
  const accuracy = attemptedTotal > 0 ? Math.round((rightTotal * 10_000) / attemptedTotal) / 100 : 0;

  const sections: ExamPatternSection[] = [
    {
      code: 'A',
      subjectKey: 'reasoning',
      nameEn: 'Part A: Reasoning',
      nameHi: 'भाग A: तर्कशक्ति',
      topicsEn: 'Analogy, Series, Coding-Decoding, Syllogism',
      topicsHi: 'सादृश्यता, श्रृंखला, कोडिंग-डिकोडिंग',
      questionCount: 20,
      sortOrder: 1,
    },
    {
      code: 'B',
      subjectKey: 'gk',
      nameEn: 'Part B: GK & GA',
      nameHi: 'भाग B: सामान्य ज्ञान',
      topicsEn: 'Polity, History, Economy, Static GK',
      topicsHi: 'राजव्यवस्था, इतिहास, अर्थव्यवस्था',
      questionCount: 20,
      sortOrder: 2,
    },
    {
      code: 'C',
      subjectKey: 'maths',
      nameEn: 'Part C: Maths',
      nameHi: 'भाग C: गणित',
      topicsEn: 'Percentage, Profit-Loss, Mensuration, Ratio',
      topicsHi: 'प्रतिशत, लाभ-हानि, क्षेत्रमिति',
      questionCount: 20,
      sortOrder: 3,
    },
    {
      code: 'D',
      subjectKey: 'hindi',
      nameEn: 'Part D: Hindi',
      nameHi: 'भाग D: हिंदी',
      topicsEn: 'विलोम, पर्यायवाची, मुहावरे',
      topicsHi: 'विलोम, पर्यायवाची, मुहावरे',
      questionCount: 20,
      sortOrder: 4,
    },
  ];

  const questions: PublicQuestion[] = [
    {
      id: '00000000-0000-4000-8000-000000000064',
      externalId: 'ssc-gd-q-64',
      sectionCode: 'D',
      textEn: 'Sample Part D question',
      textHi: 'नमूना भाग D प्रश्न',
      optionsEn: ['A', 'B', 'C', 'D'],
      optionsHi: ['A', 'B', 'C', 'D'],
      passageEn: null,
      passageHi: null,
      imageUrl: null,
      partDVariant: 'hindi',
    },
  ];

  const paper: PaperPayload = {
    test: {
      slug: RESULT_TEST_SLUG,
      setSlug: 'full-practice-set-1',
      examSlug: 'ssc-gd',
      language: null,
      examNameEn: 'SSC GD Constable',
      examNameHi: 'SSC GD कांस्टेबल',
      titleEn: 'Full Practice Set 1',
      titleHi: 'फुल प्रैक्टिस सेट 1',
      kind: 'full',
      durationSec: 3600,
      totalQuestions,
      totalMarks,
      marksCorrect,
      marksWrong,
      cutoff: { UR: 120 },
      youtubeUrl: 'https://www.youtube.com/watch?v=sscgdset1sol&t=0s',
      sourceLabel: 'SSC GD Latest Pattern',
      startsAt: null,
    },
    previews: {
      full: {
        slug: 'ssc-gd-full-practice-set-2',
        setSlug: 'full-practice-set-2',
        kind: 'full',
        titleEn: 'SSC GD Full Practice Set 2',
        titleHi: 'SSC GD फुल प्रैक्टिस सेट 2',
        totalQuestions: 80,
        totalMarks: 160,
        durationSec: 3600,
      },
      subjects: {
        B: {
          slug: 'ssc-gd-gk-sectional-set-1',
          setSlug: 'gk-sectional-set-1',
          kind: 'subject',
          titleEn: 'SSC GD GK & GA Sectional Set 1 (10 Min)',
          titleHi: 'SSC GD सामान्य ज्ञान सेक्शनल सेट 1',
          totalQuestions: 20,
          totalMarks: 40,
          durationSec: 600,
        },
      },
      shift: {
        slug: 'ssc-gd-2026-feb-14-shift-1',
        setSlug: '2026-feb-14-shift-1',
        kind: 'pyq_shift',
        titleEn: 'SSC GD 14 Feb 2026 Shift 1 Solved Paper',
        titleHi: 'SSC GD 14 फरवरी 2026 शिफ्ट 1 पेपर',
        totalQuestions: 80,
        totalMarks: 160,
        durationSec: 3600,
      },
    },
    sections,
    questions,
  };

  const result: StoredResultPayload = {
    testSlug: RESULT_TEST_SLUG,
    lang: 'en',
    partD: 'hindi',
    score,
    totalMarks,
    correct: rightTotal,
    wrong: wrongTotal,
    attempted: attemptedTotal,
    unattempted: unattemptedTotal,
    accuracy,
    timeTakenSec: balanced.timeSec,
    cutoff: { UR: 120 },
    percentile: balanced.percentile,
    scoreBand: 'mid',
    chapters: chapterSummaries,
    solutions: resultFixture.sampleQuestions
      .filter((q) => !q.partDVariant || q.partDVariant === 'hindi')
      .map((q) => ({
        id: '00000000-0000-4000-8000-' + String(q.qNo).padStart(12, '0'),
        externalId: String(q.qNo),
        sectionCode: q.sec,
        selectedIndex: q.userChoice as OptionIndex | null,
        correctIndex: q.correctChoice as OptionIndex,
        timeSpentSec: parseInt(q.timeSpent, 10),
        textEn: q.textEn,
        textHi: q.textHi,
        optionsEn: q.optionsEn,
        optionsHi: q.optionsHi,
        passageEn: null,
        passageHi: null,
        imageUrl: null,
        chapterNameEn: q.chapterEn,
        chapterNameHi: q.chapterHi,
        chapterId: null,
        chapterSlug: null,
        partDVariant: q.partDVariant === 'hindi' ? 'hindi' : null,
        explanationEn: q.solEn,
        explanationHi: q.solHi,
        links: { short: q.ytShortUrl, doubt: q.fbDoubtUrl },
      })),
    chapterLinks: Object.fromEntries(
      activeChapters.map((ch) => [ch.id, { yt_t: ch.ytSec, drill_url: ch.previewUrl }]),
    ),
    savedAt: '2026-12-01T10:30:00.000Z',
  };

  return { paper, result };
}

export async function seedResultRouteMocks(page: Page): Promise<void> {
  const { paper, result } = buildResultFixtureData();
  await page.route('**/api/mocks/*/paper**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, data: route.request().method() === 'POST' ? { paper: paper, clientAttemptUid: route.request().postDataJSON().resumeUid ?? crypto.randomUUID() } : paper }),
    });
  });
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, JSON.stringify(value));
    },
    { key: `omt:result:${RESULT_TEST_SLUG}`, value: result },
  );
}
