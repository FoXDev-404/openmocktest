import type {
  AttemptResponses,
  ExamPatternSection,
  Lang,
  PaperPayload,
  PartDChoice,
  PublicQuestion,
  ResponseEntry,
} from '@/types/domain';

export type PaletteStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked'
  | 'answered_marked';

export type PaletteCounts = {
  total: number;
  answered: number;
  notAnswered: number;
  notVisited: number;
  marked: number;
  answeredMarked: number;
  totalAnswered: number;
  totalMarked: number;
};

export type SectionBreakdownRow = {
  code: string;
  subjectKey: ExamPatternSection['subjectKey'];
  name: string;
  qs: number;
  qRange: string;
  idealMin: number;
  topics: string;
  pct: number;
  firstQuestionIndex: number;
};

export function paletteState(
  entry: ResponseEntry | undefined,
  visited: boolean,
): PaletteStatus {
  const hasSelection = entry !== undefined && entry.sel !== null;
  const isMarked = entry?.m === true;

  if (hasSelection && isMarked) return 'answered_marked';
  if (isMarked) return 'marked';
  if (hasSelection) return 'answered';
  if (visited) return 'not_answered';
  return 'not_visited';
}

export function remainingSeconds(
  startedAtMs: number | null,
  durationSec: number,
  nowMs: number,
): number {
  if (durationSec <= 0) return 0;
  if (startedAtMs === null) return Math.round(durationSec);
  const endMs = startedAtMs + durationSec * 1000;
  return Math.max(0, Math.ceil((endMs - nowMs) / 1000));
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatQuestionStopwatch(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  return `${String(clamped).padStart(2, '0')}s`;
}

export function paletteCounts(
  questions: readonly { id: string }[],
  responses: Readonly<AttemptResponses>,
  visited: Readonly<Record<string, boolean>>,
): PaletteCounts {
  let answered = 0;
  let notAnswered = 0;
  let notVisited = 0;
  let marked = 0;
  let answeredMarked = 0;

  for (const question of questions) {
    const status = paletteState(responses[question.id], visited[question.id] === true);
    switch (status) {
      case 'answered':
        answered++;
        break;
      case 'not_answered':
        notAnswered++;
        break;
      case 'not_visited':
        notVisited++;
        break;
      case 'marked':
        marked++;
        break;
      case 'answered_marked':
        answeredMarked++;
        break;
    }
  }

  return {
    total: questions.length,
    answered,
    notAnswered,
    notVisited,
    marked,
    answeredMarked,
    totalAnswered: answered + answeredMarked,
    totalMarked: marked + answeredMarked,
  };
}

export function paperHasPartDVariants(questions: readonly PublicQuestion[]): boolean {
  return questions.some((question) => question.partDVariant !== null);
}

export function filterQuestionsForPartD(
  questions: readonly PublicQuestion[],
  partD: PartDChoice | null,
): PublicQuestion[] {
  if (!paperHasPartDVariants(questions)) return [...questions];
  const chosen = partD ?? 'hindi';
  return questions.filter(
    (question) => question.partDVariant === null || question.partDVariant === chosen,
  );
}

/** Deterministic FNV-1a signature for detecting paper changes across resumed attempts. */
export function computePaperHash(paper: PaperPayload): string {
  const signature = JSON.stringify({
    slug: paper.test.slug,
    language: paper.test.language,
    durationSec: paper.test.durationSec,
    marksCorrect: paper.test.marksCorrect,
    marksWrong: paper.test.marksWrong,
    sections: paper.sections.map((section) => [section.code, section.questionCount]),
    questions: paper.questions.map((question) => [question.id, question.partDVariant]),
  });

  let hash = 0x811c9dc5;
  for (let i = 0; i < signature.length; i++) {
    hash ^= signature.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function formatMarkNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);
  if (Math.abs(value - 1 / 3) < 1e-10) return '1/3';
  return value.toFixed(2);
}

export function buildSectionBreakdownRows(
  sections: readonly ExamPatternSection[],
  questions: readonly PublicQuestion[],
  durationSec: number,
  lang: Lang,
): SectionBreakdownRow[] {
  const countsByCode = new Map<string, number>();
  const firstIndexByCode = new Map<string, number>();
  const positionsByCode = new Map<string, number[]>();
  questions.forEach((question, index) => {
    countsByCode.set(question.sectionCode, (countsByCode.get(question.sectionCode) ?? 0) + 1);
    if (!firstIndexByCode.has(question.sectionCode)) {
      firstIndexByCode.set(question.sectionCode, index);
    }
    const list = positionsByCode.get(question.sectionCode) ?? [];
    list.push(index + 1);
    positionsByCode.set(question.sectionCode, list);
  });

  const totalQs = sections.reduce(
    (sum, section) => sum + (countsByCode.get(section.code) ?? section.questionCount),
    0,
  );
  const totalMin = Math.max(1, Math.round(durationSec / 60));

  let cursor = 1;
  return sections.map((section) => {
    const positions = positionsByCode.get(section.code);
    const qs = countsByCode.get(section.code) ?? section.questionCount;
    const isContiguous =
      positions !== undefined &&
      positions.length > 0 &&
      positions.every((pos, idx) => idx === 0 || pos === positions[idx - 1]! + 1);

    let qRange: string;
    if (qs <= 0) {
      qRange = '—';
    } else if (positions && positions.length > 0 && !isContiguous) {
      qRange =
        lang === 'hi'
          ? `${positions.length} मिश्रित (Q${positions[0]} से)`
          : `${positions.length} Mixed (starts Q${positions[0]})`;
    } else {
      const start = positions?.[0] ?? cursor;
      const end = positions ? positions[positions.length - 1]! : cursor + qs - 1;
      qRange = start === end ? `Q${start}` : `Q${start}–Q${end}`;
    }
    cursor += qs;

    const pct = totalQs > 0 ? Math.round((qs / totalQs) * 100) : 0;
    const idealMin = totalQs > 0 ? Math.max(1, Math.round((qs / totalQs) * totalMin)) : 0;

    return {
      code: section.code,
      subjectKey: section.subjectKey,
      name: lang === 'hi' ? section.nameHi : section.nameEn,
      qs,
      qRange,
      idealMin,
      topics: lang === 'hi' ? section.topicsHi : section.topicsEn,
      pct,
      firstQuestionIndex: firstIndexByCode.get(section.code) ?? 0,
    };
  });
}
