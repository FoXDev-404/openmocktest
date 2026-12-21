import type { Page } from '@playwright/test';
import attemptFixture from '../fixtures/attempt.json';
import type { ExamPatternSection, PaperPayload, PublicQuestion, SubjectKey } from '../../src/types/domain';

type FixtureChapter = {
  subject: string;
  chapter: string;
};

type FixtureQuestion = {
  id: number;
  subject: string;
  chapter: string;
  subtopic: string;
  diff: string;
  qEn: string;
  qHi: string;
  optsEn: string[];
  optsHi: string[];
};

const SUBJECT_TO_SECTION: Readonly<
  Record<
    string,
    { code: string; subjectKey: SubjectKey; nameHi: string; sortOrder: number }
  >
> = {
  'General Awareness': {
    code: 'A',
    subjectKey: 'gk',
    nameHi: 'सामान्य जागरूकता',
    sortOrder: 1,
  },
  Mathematics: {
    code: 'B',
    subjectKey: 'maths',
    nameHi: 'गणित',
    sortOrder: 2,
  },
  Reasoning: {
    code: 'C',
    subjectKey: 'reasoning',
    nameHi: 'तर्कशक्ति',
    sortOrder: 3,
  },
};

/**
 * Build a safe PaperPayload (no answer keys) from tests/fixtures/attempt.json
 * so parity and visual specs can exercise the real CBT page without a live DB.
 */
export function buildAttemptPaperPayload(language: 'en' | 'hi' | null = null): PaperPayload {
  const rawQuestions = attemptFixture.questions as FixtureQuestion[];
  const rawChapters = attemptFixture.chapters as FixtureChapter[];

  const topicsBySubject = new Map<string, string[]>();
  for (const row of rawChapters) {
    const existing = topicsBySubject.get(row.subject) ?? [];
    if (existing.length < 2 && !existing.includes(row.chapter)) {
      existing.push(row.chapter);
      topicsBySubject.set(row.subject, existing);
    }
  }

  const countsBySubject = new Map<string, number>();
  for (const q of rawQuestions) {
    countsBySubject.set(q.subject, (countsBySubject.get(q.subject) ?? 0) + 1);
  }

  const sections: ExamPatternSection[] = Object.entries(SUBJECT_TO_SECTION).map(
    ([subjectName, meta]) => ({
      code: meta.code,
      subjectKey: meta.subjectKey,
      nameEn: subjectName,
      nameHi: meta.nameHi,
      topicsEn: (topicsBySubject.get(subjectName) ?? [subjectName]).join(', '),
      topicsHi: meta.nameHi,
      questionCount: countsBySubject.get(subjectName) ?? 0,
      sortOrder: meta.sortOrder,
    }),
  );

  const questions: PublicQuestion[] = rawQuestions.map((q) => {
    const section = SUBJECT_TO_SECTION[q.subject];
    const sectionCode = section ? section.code : 'A';
    return {
      id: `00000000-0000-4000-8000-${String(q.id).padStart(12, '0')}`,
      externalId: `ntpc-q-${q.id}`,
      sectionCode,
      textEn: language === 'hi' ? null : q.qEn,
      textHi: language === 'en' ? null : q.qHi,
      optionsEn: language === 'hi' ? null : q.optsEn,
      optionsHi: language === 'en' ? null : q.optsHi,
      passageEn: null,
      passageHi: null,
      imageUrl: null,
      partDVariant: null,
    };
  });

  return {
    test: {
      slug: 'rrb-ntpc-cbt-1-mock-test-01',
      setSlug: 'cbt-1-mock-test-01',
      examSlug: 'rrb-ntpc',
      language,
      examNameEn: 'RRB NTPC Graduate 2026',
      examNameHi: 'RRB NTPC स्नातक 2026',
      titleEn: 'CBT-1 Full Mock Test #01',
      titleHi: 'CBT-1 मॉक टेस्ट #01',
      kind: 'full',
      durationSec: 5400,
      totalQuestions: questions.length,
      totalMarks: questions.length,
      marksCorrect: 1,
      marksWrong: 0.33,
      cutoff: { UR: 60, OBC: 54, EWS: 54, SC: 45, ST: 40 },
      youtubeUrl: null,
      sourceLabel: 'CEN 06/2026 Latest Pattern',
      startsAt: null,
    },
    sections,
    questions,
  };
}

export async function mockAttemptPaperRoute(page: Page): Promise<void> {
  const payload = buildAttemptPaperPayload();
  await page.route('**/api/mocks/*/paper**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, data: route.request().method() === 'POST' ? { paper: payload, clientAttemptUid: route.request().postDataJSON().resumeUid ?? crypto.randomUUID() } : payload }),
    });
  });
}
