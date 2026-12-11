import { attemptPayloadSchema, submitUserAttempt } from '@/server/attempts';
import { requireUser } from '@/server/auth';
import { fail, ok, parseBody, PRIVATE_NO_STORE_HEADERS } from '@/server/http';

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(request, attemptPayloadSchema, PRIVATE_NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;

  const result = await submitUserAttempt(auth.user.id, parsed.data);
  if (!result.ok) {
    return fail(result.status, result.code, result.message, PRIVATE_NO_STORE_HEADERS);
  }
  return ok(result.data, { headers: PRIVATE_NO_STORE_HEADERS });
}
