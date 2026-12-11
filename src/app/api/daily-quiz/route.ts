import { loadDailyQuiz, secondsUntilMidnightIst } from '@/server/daily-quiz';
import { fail, NO_STORE_HEADERS, ok } from '@/server/http';

export async function GET() {
  const now = new Date();
  const quiz = await loadDailyQuiz(now);
  if (!quiz) {
    return fail(404, 'NO_DAILY_QUIZ', 'No daily quiz is scheduled for today.', NO_STORE_HEADERS);
  }

  const ttl = secondsUntilMidnightIst(now);
  return ok(quiz, {
    headers: {
      'Cache-Control': `public, s-maxage=${ttl}, stale-while-revalidate=60`,
    },
  });
}
