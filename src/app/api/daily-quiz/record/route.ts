import { z } from 'zod';
import { requireUser } from '@/server/auth';
import { recordDailyQuizAttempt } from '@/server/daily-quiz';
import { fail, ok, parseBody, PRIVATE_NO_STORE_HEADERS } from '@/server/http';

const recordSchema = z.strictObject({
  answers: z.record(
    z.uuid(),
    z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).nullable(),
  ),
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(request, recordSchema, PRIVATE_NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;

  const result = await recordDailyQuizAttempt({
    userId: auth.user.id,
    answers: parsed.data.answers,
  });
  if (!result.ok) {
    return fail(result.status, result.code, result.message, PRIVATE_NO_STORE_HEADERS);
  }
  return ok(result.data, { headers: PRIVATE_NO_STORE_HEADERS });
}
