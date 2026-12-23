import { requireUser } from '@/server/auth';
import { z } from 'zod';
import { adminClient } from '@/lib/supabase/admin';
import { fail, ok, parseBody, PRIVATE_NO_STORE_HEADERS } from '@/server/http';
import { profilePatchSchema, updateProfileFields } from '@/server/user-data';

export async function DELETE(request: Request) {
  const auth = await requireUser({ live: true });
  if (!auth.ok) return auth.response;
  const headers = PRIVATE_NO_STORE_HEADERS;
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return fail(403, 'INVALID_ORIGIN', 'Use the account settings page.', headers);
  }
  const parsed = await parseBody(request, z.strictObject({ confirm: z.literal(true) }), headers);
  if (!parsed.ok) return parsed.response;
  const { error } = await adminClient().auth.admin.deleteUser(auth.user.id);
  if (error) return fail(502, 'DELETE_FAILED', 'Account deletion failed.', headers);
  await auth.supabase.auth.signOut({ scope: 'local' });
  return ok({ deleted: true }, { headers });
}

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
