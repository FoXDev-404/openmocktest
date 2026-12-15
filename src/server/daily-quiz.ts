import 'server-only';

import { and, desc, eq, inArray, lte, sql } from 'drizzle-orm';
import { hasDatabaseConfig } from '@/db';
import type { DbClient } from '@/db/client';
import { chapters, dailyQuizzes, questions, userDailyQuizAttempts } from '@/db/schema';
import { gradeAttempt } from '@/lib/grading';
import { withDb } from '@/server/http';
import type { ServiceResult } from '@/server/attempts';
import type {
  DailyQuizCheckResult,
  DailyQuizPayload,
  DailyQuizPublicQuestion,
  DailyQuizRecordResult,
  OptionIndex,
  SubjectKey,
} from '@/types/domain';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function istDateString(now = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function secondsUntilMidnightIst(now = new Date()): number {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const nextMidnightIst = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1, 0, 0, 0);
  const nextMidnightUtcMs = nextMidnightIst - IST_OFFSET_MS;
  return Math.max(1, Math.min(86400, Math.floor((nextMidnightUtcMs - now.getTime()) / 1000)));
}

export type DailyQuizQuestionRow = {
  id: string;
  textEn: string | null;
  textHi: string | null;
  optionsEn: string[] | null;
  optionsHi: string[] | null;
  passageEn: string | null;
  passageHi: string | null;
  imageUrl: string | null;
  chapterNameEn: string | null;
  chapterNameHi: string | null;
  subjectKey: SubjectKey | null;
};

export function hasThreeQuizIds(ids: readonly string[]) {
  return ids.length === 3 && ids.every((id) => typeof id === 'string' && id.length > 0) &&
    new Set(ids).size === 3;
}

export function buildDailyQuizPayload(
  quizDate: string,
  orderedIds: readonly string[],
  rows: readonly DailyQuizQuestionRow[],
): DailyQuizPayload {
  const byId = new Map<string, DailyQuizPublicQuestion>();
  for (const row of rows) {
    byId.set(row.id, {
      id: row.id,
      textEn: row.textEn,
      textHi: row.textHi,
      optionsEn: row.optionsEn,
      optionsHi: row.optionsHi,
      passageEn: row.passageEn,
      passageHi: row.passageHi,
      imageUrl: row.imageUrl,
      chapterNameEn: row.chapterNameEn,
      chapterNameHi: row.chapterNameHi,
      subjectKey: row.subjectKey,
    });
  }

  const orderedQuestions: DailyQuizPublicQuestion[] = [];
  for (const id of orderedIds) {
    const question = byId.get(id);
    if (question) orderedQuestions.push(question);
  }

  return { quizDate, questions: orderedQuestions };
}

export async function loadDailyQuiz(
  now = new Date(),
  dbOverride?: DbClient,
): Promise<DailyQuizPayload | null> {
  if (!dbOverride && !hasDatabaseConfig()) return null;
  const quizDate = istDateString(now);
  return withDb(async (db) => {
    let [quiz] = await db
      .select({ quizDate: dailyQuizzes.quizDate, questionIds: dailyQuizzes.questionIds })
      .from(dailyQuizzes)
      .where(eq(dailyQuizzes.quizDate, quizDate));

    if (!quiz) {
      [quiz] = await db
        .select({ quizDate: dailyQuizzes.quizDate, questionIds: dailyQuizzes.questionIds })
        .from(dailyQuizzes)
        .where(lte(dailyQuizzes.quizDate, quizDate))
        .orderBy(desc(dailyQuizzes.quizDate))
        .limit(1);
    }

    if (!quiz || !hasThreeQuizIds(quiz.questionIds)) return null;

    const rows = await db
      .select({
        id: questions.id,
        textEn: questions.textEn,
        textHi: questions.textHi,
        optionsEn: questions.optionsEn,
        optionsHi: questions.optionsHi,
        passageEn: questions.passageEn,
        passageHi: questions.passageHi,
        imageUrl: questions.imageUrl,
        chapterNameEn: chapters.nameEn,
        chapterNameHi: chapters.nameHi,
        subjectKey: chapters.subjectKey,
      })
      .from(questions)
      .leftJoin(chapters, eq(questions.chapterId, chapters.id))
      .where(and(inArray(questions.id, quiz.questionIds), eq(questions.status, 'published')));

    if (rows.length !== quiz.questionIds.length) return null;
    return buildDailyQuizPayload(quiz.quizDate, quiz.questionIds, rows);
  }, dbOverride);
}

function gradeQuiz(
  rows: readonly { id: string; correctIndex: OptionIndex }[],
  answers: Readonly<Record<string, OptionIndex | null>>,
) {
  return gradeAttempt({
    questions: rows.map((row) => ({
      id: row.id,
      correct_index: row.correctIndex,
      chapterId: null,
      section: 'daily',
      partDVariant: null,
    })),
    responses: Object.fromEntries(rows.map((row) => [row.id, { sel: answers[row.id] }])),
    marks: { correct: 2, wrong: 0 },
    chapters: [],
  });
}
export async function checkDailyQuizAnswer(
  { questionId, selected }: { questionId: string; selected: OptionIndex },
  dbOverride?: DbClient,
): Promise<ServiceResult<DailyQuizCheckResult>> {
  return withDb(async (db) => {
    const [quizHit] = await db
      .select({ quizDate: dailyQuizzes.quizDate })
      .from(dailyQuizzes)
      .where(
        and(
          lte(dailyQuizzes.quizDate, istDateString()),
          sql`${questionId}::uuid = any(${dailyQuizzes.questionIds})`,
        ),
      )
      .orderBy(desc(dailyQuizzes.quizDate))
      .limit(1);

    if (!quizHit) {
      return {
        ok: false,
        status: 404,
        code: 'DAILY_QUESTION_NOT_FOUND',
        message: 'Daily quiz question not found.',
      };
    }

    const [question] = await db
      .select({
        id: questions.id,
        correctIndex: questions.correctIndex,
        explanationEn: questions.explanationEn,
        explanationHi: questions.explanationHi,
      })
      .from(questions)
      .where(and(eq(questions.id, questionId), eq(questions.status, 'published')));

    if (!question) {
      return {
        ok: false,
        status: 404,
        code: 'DAILY_QUESTION_NOT_FOUND',
        message: 'Daily quiz question not found.',
      };
    }

    return {
      ok: true,
      data: {
        questionId: question.id,
        selected,
        isCorrect: gradeQuiz([question], { [questionId]: selected }).correct === 1,
        correctIndex: question.correctIndex,
        explanationEn: question.explanationEn,
        explanationHi: question.explanationHi,
      },
    };
  }, dbOverride);
}

export async function recordDailyQuizAttempt(
  {
    userId,
    answers,
    now = new Date(),
  }: {
    userId: string;
    answers: Readonly<Record<string, OptionIndex | null>>;
    now?: Date;
  },
  dbOverride?: DbClient,
): Promise<ServiceResult<DailyQuizRecordResult>> {
  const quizDate = istDateString(now);
  return withDb(async (db) => {
    let [quiz] = await db
      .select({ quizDate: dailyQuizzes.quizDate, questionIds: dailyQuizzes.questionIds })
      .from(dailyQuizzes)
      .where(eq(dailyQuizzes.quizDate, quizDate));

    if (!quiz) {
      [quiz] = await db
        .select({ quizDate: dailyQuizzes.quizDate, questionIds: dailyQuizzes.questionIds })
        .from(dailyQuizzes)
        .where(lte(dailyQuizzes.quizDate, quizDate))
        .orderBy(desc(dailyQuizzes.quizDate))
        .limit(1);
    }

    if (!quiz || !hasThreeQuizIds(quiz.questionIds)) {
      return {
        ok: false,
        status: 404,
        code: 'NO_DAILY_QUIZ',
        message: 'No daily quiz is scheduled for today.',
      };
    }

    const questionRows = await db
      .select({ id: questions.id, correctIndex: questions.correctIndex })
      .from(questions)
      .where(and(inArray(questions.id, quiz.questionIds), eq(questions.status, 'published')));

    if (
      questionRows.length !== 3 ||
      Object.keys(answers).length !== 3 ||
      questionRows.some((q) => answers[q.id] == null)
    ) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_QUIZ_ANSWERS',
        message: 'Answer all three questions in today’s quiz.',
      };
    }
    const { score } = gradeQuiz(questionRows, answers);

    const [inserted] = await db
      .insert(userDailyQuizAttempts)
      .values({ userId, quizDate: quiz.quizDate, score })
      .onConflictDoNothing({
        target: [userDailyQuizAttempts.userId, userDailyQuizAttempts.quizDate],
      })
      .returning({ quizDate: userDailyQuizAttempts.quizDate, score: userDailyQuizAttempts.score });

    if (inserted) {
      return {
        ok: true,
        data: { quizDate: inserted.quizDate, score: inserted.score, alreadyRecorded: false },
      };
    }

    const [existing] = await db
      .select({ quizDate: userDailyQuizAttempts.quizDate, score: userDailyQuizAttempts.score })
      .from(userDailyQuizAttempts)
      .where(
        and(eq(userDailyQuizAttempts.userId, userId), eq(userDailyQuizAttempts.quizDate, quiz.quizDate)),
      );

    return {
      ok: true,
      data: {
        quizDate: existing?.quizDate ?? quiz.quizDate,
        score: existing?.score ?? score,
        alreadyRecorded: true,
      },
    };
  }, dbOverride);
}
