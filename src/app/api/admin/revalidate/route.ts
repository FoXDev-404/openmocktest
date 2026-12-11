import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';

const MAX_BODY_BYTES = 64 * 1024;
const tags = z.array(z.union([
  z.literal('catalog'),
  z.string().max(255).regex(/^mock:[a-z0-9]+(?:-[a-z0-9]+)*$/),
])).length(2).refine((values) => values.filter((tag) => tag === 'catalog').length === 1);
const payload = z.strictObject({ tags });

function error(status: number, code: string, message: string) {
  return Response.json({ ok: false, error: { code, message } }, { status });
}

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

async function readJson(request: Request): Promise<{ body: unknown } | { tooLarge: true }> {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) return { tooLarge: true };

  const reader = request.body?.getReader();
  if (!reader) return { body: null };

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
        return { tooLarge: true };
      }
      text += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(text + decoder.decode());
    return { body };
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const secret = process.env.ADMIN_IMPORT_SECRET;
  if (!secret) return error(503, 'ADMIN_UNAVAILABLE', 'Revalidation is unavailable.');
  const provided = request.headers.get('x-admin-secret') ?? '';
  if (!timingSafeEqual(digest(provided), digest(secret))) {
    return error(401, 'UNAUTHORIZED', 'Invalid admin credentials.');
  }

  let result: Awaited<ReturnType<typeof readJson>>;
  try {
    result = await readJson(request);
  } catch {
    return error(400, 'INVALID_JSON', 'Expected a JSON body.');
  }
  if ('tooLarge' in result) return error(413, 'BODY_TOO_LARGE', 'Request body exceeds 64 KB.');

  const parsed = payload.safeParse(result.body);
  if (!parsed.success) return error(400, 'INVALID_TAGS', 'Expected the catalog and mock:<slug> tags.');

  try {
    for (const tag of parsed.data.tags) revalidateTag(tag);
  } catch {
    return error(500, 'REVALIDATION_FAILED', 'Cache revalidation failed.');
  }
  return Response.json({ ok: true, data: { tags: parsed.data.tags } });
}
