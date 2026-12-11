import { attemptPayloadSchema, gradeGuestAttempt } from '@/server/attempts';
import { fail, NO_STORE_HEADERS, ok, parseBody } from '@/server/http';

export async function POST(request: Request) {
  const parsed = await parseBody(request, attemptPayloadSchema, NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;

  const result = await gradeGuestAttempt(parsed.data);
  if (!result.ok) {
    return fail(result.status, result.code, result.message, NO_STORE_HEADERS);
  }
  return ok(result.data, { headers: NO_STORE_HEADERS });
}
