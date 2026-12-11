import 'server-only';

import type { z } from 'zod';
import type { DbClient } from '@/db/client';
import { getDb } from '@/db';

export const MAX_BODY_BYTES = 64 * 1024;

export const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;
export const PRIVATE_NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

export function ok<T>(data: T, init?: ResponseInit) {
  return Response.json({ ok: true, data }, init);
}

export function fail(status: number, code: string, message: string, headers?: HeadersInit) {
  return Response.json({ ok: false, error: { code, message } }, { status, headers });
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; body: unknown } | { ok: false; status: 400 | 413; code: string; message: string }> {
  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return { ok: false, status: 413, code: 'BODY_TOO_LARGE', message: 'Request body exceeds 64 KB.' };
  }

  const reader = request.body?.getReader();
  if (!reader) return { ok: true, body: null };

  const decoder = new TextDecoder('utf-8', { fatal: true });
  let length = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, code: 'BODY_TOO_LARGE', message: 'Request body exceeds 64 KB.' };
      }
      text += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(text + decoder.decode());
    return { ok: true, body };
  } catch {
    return { ok: false, status: 400, code: 'INVALID_JSON', message: 'Expected a JSON body.' };
  } finally {
    reader.releaseLock();
  }
}

export async function parseBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  headers?: HeadersInit,
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  const json = await readJsonBody(request);
  if (!json.ok) {
    return { ok: false, response: fail(json.status, json.code, json.message, headers) };
  }
  const parsed = schema.safeParse(json.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.length ? `${issue.path.join('.')}: ` : '';
    return {
      ok: false,
      response: fail(400, 'VALIDATION_ERROR', `${path}${issue?.message ?? 'Invalid request body.'}`, headers),
    };
  }
  return { ok: true, data: parsed.data };
}

/** Run `fn` with a request-scoped DB connection unless a test connection is injected. */
export async function withDb<T>(fn: (db: DbClient) => Promise<T>, dbOverride?: DbClient): Promise<T> {
  if (dbOverride) return fn(dbOverride);
  const db = getDb();
  try {
    return await fn(db);
  } finally {
    await db.$client.end();
  }
}
