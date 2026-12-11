import { requireUser } from '@/server/auth';
import { fail, ok, parseBody, PRIVATE_NO_STORE_HEADERS } from '@/server/http';
import { profilePatchSchema, updateProfileFields } from '@/server/user-data';

export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(request, profilePatchSchema, PRIVATE_NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;

  const result = await updateProfileFields(auth.user.id, parsed.data);
  if (!result.ok) {
    return fail(result.status, result.code, result.message, PRIVATE_NO_STORE_HEADERS);
  }
  return ok(result.data, { headers: PRIVATE_NO_STORE_HEADERS });
}
