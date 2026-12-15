import type {
  AttemptGrade, ChapterStatus, ChapterSummary, OptionIndex, PartDChoice, ScoreBand, TypingResult,
} from '@/types/domain';

export type { ChapterSummary, GradeResult } from '@/types/domain';

export type GradingQuestion = {
  id: string;
  correct_index: OptionIndex;
  chapterId: string | null;
  section: string;
  partDVariant: PartDChoice | null;
};

type GradingChapter = { id: string; slug: string; nameEn: string; nameHi: string };
type Marks = { correct: number; wrong: number };
type Counts = { total: number; right: number; wrong: number };

type GradingInput = {
  /** The questions served for this attempt, including its chosen Part D variant. */
  questions: readonly GradingQuestion[];
  responses: Readonly<Record<string, { sel?: unknown } | null | undefined>>;
  /** Positive mark values. Pass the full penalty (e.g. 1 / 3 for NTPC). */
  marks: Marks;
  chapters: readonly GradingChapter[];
};

function countQuestion(counts: Counts, selected: unknown, answer: OptionIndex) {
  counts.total++;
  if (selected === answer) {
    counts.right++;
  } else if (selected === 0 || selected === 1 || selected === 2 || selected === 3) {
    counts.wrong++;
  }
}

function summarize({ total, right, wrong }: Counts, marks: Marks) {
  const attempted = right + wrong;
  // Score each group from its raw counts so recurring penalties are rounded only once.
  const usesExactThirds = marks.correct === 1 && (marks.wrong === 1 / 3 || marks.wrong === 0.3333333333);
  const rawScore = usesExactThirds ? (3 * right - wrong) / 3 : right * marks.correct - wrong * marks.wrong;
  const netMarks = Number(rawScore.toFixed(2)) || 0;
  return {
    total, right, wrong, attempted, unattempted: total - attempted, netMarks,
    maxMarks: Number((total * marks.correct).toFixed(2)),
    accuracy: attempted ? Math.round(right * 10_000 / attempted) / 100 : 0,
  };
}

function chapterStatus(accuracy: number): ChapterStatus {
  if (accuracy >= 80) return 'strong';
  if (accuracy >= 65) return 'average';
  return 'needs_focus';
}

export function gradeAttempt({ questions, responses, marks, chapters }: GradingInput): AttemptGrade {
  const overall: Counts = { total: 0, right: 0, wrong: 0 };
  const byChapter = new Map<string, Counts & { sectionCode: string }>();
  for (const question of questions) {
    const selected = responses[question.id]?.sel;
    countQuestion(overall, selected, question.correct_index);
    if (question.chapterId === null) continue;

    let counts = byChapter.get(question.chapterId);
    if (!counts) {
      counts = { total: 0, right: 0, wrong: 0, sectionCode: question.section };
      byChapter.set(question.chapterId, counts);
    }
    countQuestion(counts, selected, question.correct_index);
  }

  const summaries: ChapterSummary[] = [];
  for (const chapter of chapters) {
    const counts = byChapter.get(chapter.id);
    if (!counts) continue;
    const stats = summarize(counts, marks);
    summaries.push({
      chapterId: chapter.id, chapterSlug: chapter.slug, nameEn: chapter.nameEn, nameHi: chapter.nameHi,
      sectionCode: counts.sectionCode, ...stats, status: chapterStatus(stats.accuracy),
    });
  }

  const stats = summarize(overall, marks);
  return {
    score: stats.netMarks, totalMarks: stats.maxMarks, correct: stats.right, wrong: stats.wrong,
    attempted: stats.attempted, unattempted: stats.unattempted, accuracy: stats.accuracy,
    chapters: summaries, scoreBand: scoreBand(stats.netMarks, stats.maxMarks),
  };
}

export function topStrongest(chapters: readonly ChapterSummary[], limit = 3): ChapterSummary[] {
  return chapters.filter((chapter) => chapter.attempted > 0)
    .sort((a, b) => b.netMarks - a.netMarks || b.accuracy - a.accuracy)
    .slice(0, limit);
}

export function weakness(chapter: Pick<ChapterSummary, 'wrong' | 'unattempted'>): number {
  // Wrong answers always outrank skipped-only chapters; within wrong-answer chapters preserve weighted penalty.
  return (chapter.wrong > 0 ? 100_000 : 0) + chapter.wrong * 25 + chapter.unattempted * 14;
}

export function topWeakest(chapters: readonly ChapterSummary[], limit = 3): ChapterSummary[] {
  return chapters.filter((row) => row.wrong > 0 || row.unattempted > 0)
    .sort((a, b) => weakness(b) - weakness(a) || a.netMarks - b.netMarks)
    .slice(0, limit);
}

export function scoreBand(netMarks: number, totalMarks: number): ScoreBand {
  if (totalMarks <= 0 || netMarks < totalMarks * 0.5625) return 'low';
  if (netMarks < totalMarks * 0.75) return 'mid';
  return 'high';
}

/** Bucket values and the supplied score use the same scale. */
export function percentileFromHistogram(
  buckets: readonly { bucket: number; count: number }[], score: number,
): number | null {
  let total = 0;
  let below = 0;
  let equal = 0;
  for (const { bucket, count } of buckets) {
    total += count;
    if (bucket < score) below += count;
    if (bucket === score) equal += count;
  }
  return total < 30 ? null : Math.round((below + equal / 2) * 1000 / total) / 10;
}

export function typingResult({ typedChars, correctChars, elapsedSec }: {
  typedChars: number; correctChars: number; elapsedSec: number;
}): TypingResult {
  if (typedChars === 0) return { wpm: 0, accuracy: 100 };
  const minutes = Math.max(1, elapsedSec) / 60;
  return {
    wpm: Math.round(correctChars / 5 / minutes),
    accuracy: Math.round(correctChars / typedChars * 100),
  };
}
