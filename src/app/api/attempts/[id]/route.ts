import { z } from 'zod';
import { getUserAttemptById } from '@/server/attempts';
import { requireUser } from '@/server/auth';
import { fail, ok, PRIVATE_NO_STORE_HEADERS } from '@/server/http';

const uuidSchema = z.uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return fail(400, 'INVALID_ATTEMPT_ID', 'Attempt ID must be a valid UUID.', PRIVATE_NO_STORE_HEADERS);
  }

  const result = await getUserAttemptById(auth.user.id, parsedId.data);
  if (!result.ok) {
    return fail(result.status, result.code, result.message, PRIVATE_NO_STORE_HEADERS);
  }
  return ok(result.data, { headers: PRIVATE_NO_STORE_HEADERS });
}
