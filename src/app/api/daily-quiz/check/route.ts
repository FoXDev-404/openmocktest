import { z } from 'zod';
import { checkDailyQuizAnswer } from '@/server/daily-quiz';
import { fail, NO_STORE_HEADERS, ok, parseBody } from '@/server/http';

const checkSchema = z.strictObject({
  questionId: z.uuid(),
  selected: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
});

export async function POST(request: Request) {
  const parsed = await parseBody(request, checkSchema, NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;

  const result = await checkDailyQuizAnswer(parsed.data);
  if (!result.ok) {
    return fail(result.status, result.code, result.message, NO_STORE_HEADERS);
  }
  return ok(result.data, { headers: NO_STORE_HEADERS });
}
