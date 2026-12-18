import { hasThreeQuizIds, istDateString, loadDailyQuiz, secondsUntilMidnightIst } from '@/server/daily-quiz';
import { fail, NO_STORE_HEADERS, ok } from '@/server/http';
import { readPublicKvJson, writePublicKvJson } from '@/server/kv';
import type { DailyQuizPayload } from '@/types/domain';

export async function GET() {
  const started = performance.now();
  const now = new Date();
  const dateKey = istDateString(now);
  const kvKey = `daily-quiz:v1:${dateKey}`;

  const cached = await readPublicKvJson<DailyQuizPayload>(kvKey);
  if (cached && Array.isArray(cached.questions) && cached.quizDate <= dateKey &&
      hasThreeQuizIds(cached.questions.map((question) => question?.id))) {
    const ttl = secondsUntilMidnightIst(now);
    return ok(cached, {
      headers: {
        'Cache-Control': `public, s-maxage=${ttl}, stale-while-revalidate=60`,
        'X-Quiz-Source': 'kv',
        'Server-Timing': `quiz;dur=${(performance.now() - started).toFixed(1)};desc="KV"`,
      },
    });
  }

  let quiz: DailyQuizPayload | null;
  try {
    quiz = await loadDailyQuiz(now);
  } catch {
    return fail(503, 'DAILY_QUIZ_UNAVAILABLE', 'Daily quiz is temporarily unavailable.', {
      ...NO_STORE_HEADERS,
      'Retry-After': '2',
    });
  }
  if (!quiz) {
    return fail(404, 'NO_DAILY_QUIZ', 'No daily quiz is scheduled for today.', NO_STORE_HEADERS);
  }

  const ttl = secondsUntilMidnightIst(now);
  await writePublicKvJson(kvKey, quiz, Math.max(60, ttl));
  return ok(quiz, {
    headers: {
      'Cache-Control': `public, s-maxage=${ttl}, stale-while-revalidate=60`,
      'X-Quiz-Source': 'database',
      'Server-Timing': `quiz;dur=${(performance.now() - started).toFixed(1)};desc="Database"`,
    },
  });
}
