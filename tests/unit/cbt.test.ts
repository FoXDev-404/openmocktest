import { describe, expect, it } from 'vitest';
import {
  buildSectionBreakdownRows,
  computePaperHash,
  filterQuestionsForPartD,
  formatCountdown,
  formatMarkNumber,
  formatQuestionStopwatch,
  paletteCounts,
  paletteState,
  remainingSeconds,
} from '@/lib/cbt';
import type { PaperPayload, PublicQuestion } from '@/types/domain';
import {
  cleanQuestionTypography,
  formatIsoDatesHi,
  reflowQuestionProse,
} from '@/lib/question-prose';

describe('question prose rendering', () => {
  it('joins extracted text in both languages while preserving structure and symbols', () => {
    expect(reflowQuestionProse('A teacher divided the class<br>into three groups.')).toBe('A teacher divided the class into three groups.');
    expect(reflowQuestionProse('इस<br>प्रकार एक समूह था।<br><br>कुल कितने छात्र हैं?')).toBe('इस प्रकार एक समूह था।<br><br>कुल कितने छात्र हैं?');
    expect(reflowQuestionProse('<p>single-<br />digit</p> and Trans-<br />Himalayan, अलग-<br />अलग')).toBe('<p>single-digit</p> and Trans-Himalayan, अलग-अलग');
    expect(reflowQuestionProse('numbered 1,<br />the floor above<br />A. C lives on<br />21 <br />km/hr and ₹139 <br />अधिक')).toBe('numbered 1, the floor above A. C lives on 21 km/hr and ₹139 अधिक');
    const structured = 'Statements:<br>(I) a² + b² = c²<br>(II) x = ½<br><ul><li>first<br>second</li></ul>';
    expect(reflowQuestionProse(structured)).toBe(structured);
  });

  it('fixes Devanagari PDF matra doubles, Reph+CC doubles, and ISO Hindi dates safely', () => {
    expect(cleanQuestionTypography('राष्ट्रीीय अंतर्गगत द्वाारा वर्षष कार्ययोजना निर्मम निर्ममता')).toBe(
      'राष्ट्रीय अंतर्गत द्वारा वर्ष कार्ययोजना निर्मम निर्ममता',
    );
    expect(cleanQuestionTypography('के के. उमादेवी ने बूंद बूंद से जाने जाने वाले प्रश्न में the the लागू लागू नियम बताया।')).toBe(
      'के के. उमादेवी ने बूंद बूंद से जाने वाले प्रश्न में the लागू नियम बताया।',
    );
    expect(formatIsoDatesHi('आरआरबी एनटीपीसी स्नातक 2026-03-16 शिफ्ट 1')).toBe(
      'आरआरबी एनटीपीसी स्नातक 16 मार्च 2026 शिफ्ट 1',
    );
  });
});

function makeQuestion(id: string, sectionCode = 'A', partDVariant: 'hindi' | 'english' | null = null): PublicQuestion {
  return {
    id,
    externalId: id,
    sectionCode,
    textEn: `Question ${id}`,
    textHi: null,
    optionsEn: ['A', 'B', 'C', 'D'],
    optionsHi: null,
    passageEn: null,
    passageHi: null,
    imageUrl: null,
    partDVariant,
  };
}

describe('paletteState', () => {
  it('returns all five CBT palette states accurately including option 0', () => {
    expect(paletteState(undefined, false)).toBe('not_visited');
    expect(paletteState({ sel: null, t: 0, m: false }, false)).toBe('not_visited');
    expect(paletteState(undefined, true)).toBe('not_answered');
    expect(paletteState({ sel: null, t: 5, m: false }, true)).toBe('not_answered');
    expect(paletteState({ sel: 0, t: 3, m: false }, true)).toBe('answered');
    expect(paletteState({ sel: null, t: 4, m: true }, true)).toBe('marked');
    expect(paletteState({ sel: 2, t: 9, m: true }, true)).toBe('answered_marked');
  });
});

describe('remainingSeconds and formatters', () => {
  it('derives remaining seconds from startedAt + durationSec and clamps at zero', () => {
    const start = 1_000_000;
    expect(remainingSeconds(null, 900, start + 50_000)).toBe(900);
    expect(remainingSeconds(start, 900, start)).toBe(900);
    expect(remainingSeconds(start, 900, start + 125_400)).toBe(775);
    expect(remainingSeconds(start, 900, start + 899_999)).toBe(1);
    expect(remainingSeconds(start, 900, start + 900_000)).toBe(0);
    expect(remainingSeconds(start, 900, start + 950_000)).toBe(0);
  });

  it('formats countdown MM:SS and stopwatch seconds cleanly', () => {
    expect(formatCountdown(5400)).toBe('90:00');
    expect(formatCountdown(120)).toBe('02:00');
    expect(formatCountdown(5)).toBe('00:05');
    expect(formatCountdown(-4)).toBe('00:00');
    expect(formatQuestionStopwatch(0)).toBe('00s');
    expect(formatQuestionStopwatch(7)).toBe('07s');
    expect(formatQuestionStopwatch(85)).toBe('85s');
    expect(formatMarkNumber(1 / 3)).toBe('1/3');
    expect(formatMarkNumber(0.25)).toBe('0.25');
  });
});

describe('paletteCounts', () => {
  it('partitions all questions across the 5 states and tracks totals', () => {
    const questions = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].map((id) => makeQuestion(id));
    const counts = paletteCounts(
      questions,
      {
        q1: { sel: 0, t: 5, m: false },
        q2: { sel: 1, t: 8, m: true },
        q3: { sel: null, t: 4, m: true },
        q4: { sel: null, t: 2, m: false },
      },
      { q1: true, q2: true, q3: true, q4: true, q5: true },
    );

    expect(counts).toEqual({
      total: 6,
      answered: 1,
      answeredMarked: 1,
      marked: 1,
      notAnswered: 2,
      notVisited: 1,
      totalAnswered: 2,
      totalMarked: 2,
    });
  });
});

describe('Part D filtering, paper hash, and section breakdown', () => {
  const samplePaper: PaperPayload = {
    test: {
      slug: 'ssc-gd-set-1',
      setSlug: 'set-1',
      examSlug: 'ssc-gd',
      language: null,
      examNameEn: 'SSC GD',
      examNameHi: 'एसएससी जीडी',
      titleEn: 'Set 1',
      titleHi: 'सेट 1',
      kind: 'full',
      durationSec: 3600,
      totalQuestions: 2,
      totalMarks: 4,
      marksCorrect: 2,
      marksWrong: 0.25,
      cutoff: null,
      youtubeUrl: null,
      sourceLabel: null,
      startsAt: null,
    },
    sections: [
      {
        code: 'A',
        subjectKey: 'reasoning',
        nameEn: 'Reasoning',
        nameHi: 'तर्कशक्ति',
        topicsEn: 'Analogy, Series',
        topicsHi: 'सादृश्यता',
        questionCount: 1,
        sortOrder: 0,
      },
      {
        code: 'D',
        subjectKey: 'hindi',
        nameEn: 'Part D',
        nameHi: 'भाग D',
        topicsEn: 'Grammar',
        topicsHi: 'व्याकरण',
        questionCount: 1,
        sortOrder: 1,
      },
    ],
    questions: [
      makeQuestion('q1', 'A', null),
      makeQuestion('q2', 'D', 'hindi'),
      makeQuestion('q3', 'D', 'english'),
    ],
  };

  it('filters Part D variants cleanly when variants exist', () => {
    expect(filterQuestionsForPartD(samplePaper.questions, 'hindi').map((q) => q.id)).toEqual([
      'q1',
      'q2',
    ]);
    expect(filterQuestionsForPartD(samplePaper.questions, 'english').map((q) => q.id)).toEqual([
      'q1',
      'q3',
    ]);
    const singleTrack = [makeQuestion('q1', 'A', null)];
    expect(filterQuestionsForPartD(singleTrack, null)).toHaveLength(1);
  });

  it('computes stable paper hashes that change when questions change', () => {
    const hash1 = computePaperHash(samplePaper);
    const hash2 = computePaperHash({
      ...samplePaper,
      test: { ...samplePaper.test, durationSec: 5400 },
    });
    expect(hash1).toMatch(/^[0-9a-f]{8}$/);
    expect(hash2).not.toBe(hash1);
    expect(computePaperHash({
      ...samplePaper,
      test: { ...samplePaper.test, language: 'hi' },
    })).not.toBe(hash1);
  });

  it('builds sequential section breakdown rows from PaperPayload sections', () => {
    const active = filterQuestionsForPartD(samplePaper.questions, 'english');
    const rows = buildSectionBreakdownRows(samplePaper.sections, active, 3600, 'en');
    expect(rows).toEqual([
      {
        code: 'A',
        subjectKey: 'reasoning',
        name: 'Reasoning',
        qs: 1,
        qRange: 'Q1',
        idealMin: 30,
        topics: 'Analogy, Series',
        pct: 50,
        firstQuestionIndex: 0,
      },
      {
        code: 'D',
        subjectKey: 'hindi',
        name: 'Part D',
        qs: 1,
        qRange: 'Q2',
        idealMin: 30,
        topics: 'Grammar',
        pct: 50,
        firstQuestionIndex: 1,
      },
    ]);
  });

  it('marks non-contiguous interleaved section questions accurately', () => {
    const interleaved = [
      makeQuestion('q1', 'D', 'hindi'),
      makeQuestion('q2', 'A'),
      makeQuestion('q3', 'D', 'hindi'),
    ];
    const rows = buildSectionBreakdownRows(samplePaper.sections, interleaved, 3600, 'en');
    expect(rows[0]).toMatchObject({ code: 'A', qRange: 'Q2', firstQuestionIndex: 1 });
    expect(rows[1]).toMatchObject({ code: 'D', qRange: '2 Mixed (starts Q1)', firstQuestionIndex: 0 });
  });
});
