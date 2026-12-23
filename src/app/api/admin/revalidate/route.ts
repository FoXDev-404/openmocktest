import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { EXAM_HUBS } from '@/config/exams';
import { fail, ok, readJsonBody } from '@/server/http';
import { invalidateCatalogKvCaches, refreshPublicPaper } from '@/server/public-paper-cache';

const tags = z.array(z.union([
  z.literal('catalog'),
  z.string().max(255).regex(/^mock:[a-z0-9]+(?:-[a-z0-9]+)*$/),
])).min(1).max(2)
  .refine((values) => new Set(values).size === values.length)
  .refine((values) => values.filter((tag) => tag === 'catalog').length <= 1)
  .refine((values) => values.filter((tag) => tag.startsWith('mock:')).length <= 1);
const payload = z.strictObject({ tags });

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

export async function POST(request: Request) {
  const secret = process.env.ADMIN_IMPORT_SECRET;
  if (!secret) return fail(503, 'ADMIN_UNAVAILABLE', 'Revalidation is unavailable.');
  const provided = request.headers.get('x-admin-secret') ?? '';
  if (!timingSafeEqual(digest(provided), digest(secret))) {
    return fail(401, 'UNAUTHORIZED', 'Invalid admin credentials.');
  }

  const result = await readJsonBody(request);
  if (!result.ok) return fail(result.status, result.code, result.message);

  const parsed = payload.safeParse(result.body);
  if (!parsed.success) return fail(400, 'INVALID_TAGS', 'Expected catalog and/or one mock:<slug> tag.');

  try {
    const paperTag = parsed.data.tags.find((tag) => tag.startsWith('mock:'));
    if (paperTag) await refreshPublicPaper(paperTag.slice('mock:'.length));
    if (parsed.data.tags.includes('catalog')) {
      await invalidateCatalogKvCaches(EXAM_HUBS.map((hub) => hub.id));
    }
    for (const tag of parsed.data.tags) revalidateTag(tag);
  } catch {
    return fail(500, 'REVALIDATION_FAILED', 'Cache revalidation failed.');
  }
  return ok({ tags: parsed.data.tags });
}
