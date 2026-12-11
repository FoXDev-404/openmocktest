import { z } from 'zod';
import { requireUser } from '@/server/auth';
import { fail, ok, parseBody, PRIVATE_NO_STORE_HEADERS } from '@/server/http';
import {
  bookmarkDeleteSchema,
  bookmarkUpsertSchema,
  deleteBookmark,
  upsertBookmark,
} from '@/server/user-data';

const uuidSchema = z.uuid();

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(request, bookmarkUpsertSchema, PRIVATE_NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;

  const result = await upsertBookmark(auth.user.id, parsed.data);
  if (!result.ok) {
    return fail(result.status, result.code, result.message, PRIVATE_NO_STORE_HEADERS);
  }
  return ok(result.data, { headers: PRIVATE_NO_STORE_HEADERS });
}

export async function DELETE(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const queryId = url.searchParams.get('questionId');

  let questionId: string;
  if (queryId !== null) {
    const parsedQuery = uuidSchema.safeParse(queryId);
    if (!parsedQuery.success) {
      return fail(400, 'VALIDATION_ERROR', 'questionId must be a valid UUID.', PRIVATE_NO_STORE_HEADERS);
    }
    questionId = parsedQuery.data;
  } else {
    const parsedBody = await parseBody(request, bookmarkDeleteSchema, PRIVATE_NO_STORE_HEADERS);
    if (!parsedBody.ok) return parsedBody.response;
    questionId = parsedBody.data.questionId;
  }

  const deleted = await deleteBookmark(auth.user.id, questionId);
  return ok(deleted, { headers: PRIVATE_NO_STORE_HEADERS });
}
