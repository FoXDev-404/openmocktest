import { z } from 'zod';
import { parseBody, withDb } from '@/server/http';
import { openPaper } from '@/server/paper-versions';
import { enforceRateLimit, RATE_LIMIT_POLICIES } from '@/server/rate-limit';
import { createHash } from 'node:crypto';
import { datasetSlug } from '@/lib/validators/dataset';
import { fail, NO_STORE_HEADERS, ok } from '@/server/http';
import { computeEtag, getCachedPaperBySlug } from '@/server/papers';
import { readPublicPaperRaw } from '@/server/public-paper-cache';
import type { PaperPayload } from '@/types/domain';

const PAPER_CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
} as const;

function matchesEtag(headerValue: string | null, etag: string): boolean {
  if (!headerValue) return false;
  return headerValue.split(',').some((candidate) => {
    const trimmed = candidate.trim();
    return trimmed === '*' || trimmed.replace(/^W\//, '') === etag;
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const parsedSlug = datasetSlug.safeParse(slug);
  if (!parsedSlug.success) {
    return fail(404, 'TEST_NOT_FOUND', 'Mock test not found.', NO_STORE_HEADERS);
  }

  // Fast path: serve the stored KV string verbatim inside the envelope. The
  // stored value is JSON.stringify(paper), so hashing it yields the same ETag
  // as computeEtag(paper) without parsing and re-stringifying ~68 KB.
  const raw = await readPublicPaperRaw(parsedSlug.data);
  if (raw) {
    const etag = `"${createHash('sha256').update(raw).digest('base64url')}"`;
    const headers = { ...PAPER_CACHE_HEADERS, ETag: etag, 'X-Paper-Source': 'kv' };
    if (matchesEtag(request.headers.get('if-none-match'), etag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(`{"ok":true,"data":${raw}}`, {
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  let paper: PaperPayload | null;
  try {
    paper = await getCachedPaperBySlug(parsedSlug.data);
  } catch {
    return fail(503, 'PAPER_TEMPORARILY_UNAVAILABLE', 'The paper could not load. Please try again.', {
      ...NO_STORE_HEADERS,
      'Retry-After': '2',
    });
  }
  if (!paper) {
    return fail(404, 'TEST_NOT_FOUND', 'Mock test not found.', NO_STORE_HEADERS);
  }

  const etag = computeEtag(paper);
  const headers = { ...PAPER_CACHE_HEADERS, ETag: etag, 'X-Paper-Source': 'database' };
  if (matchesEtag(request.headers.get('if-none-match'), etag)) {
    return new Response(null, { status: 304, headers });
  }

  return ok(paper, { headers });
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const rate = await enforceRateLimit(request, RATE_LIMIT_POLICIES.paperStart);
  if (!rate.ok) return rate.response;

  const slug = datasetSlug.safeParse((await context.params).slug);
  if (!slug.success) return fail(404, 'TEST_NOT_FOUND', 'Mock test not found.', NO_STORE_HEADERS);
  const parsed = await parseBody(request, z.strictObject({ resumeUid: z.uuid().optional() }), NO_STORE_HEADERS);
  if (!parsed.ok) return parsed.response;
  try {
    const start = await withDb(db => openPaper(db, slug.data, parsed.data.resumeUid));
    return start ? ok(start, { headers: NO_STORE_HEADERS })
      : fail(404, 'TEST_NOT_FOUND', 'Paper unavailable.', NO_STORE_HEADERS);
  } catch {
    return fail(503, 'PAPER_TEMPORARILY_UNAVAILABLE', 'The paper could not load. Please try again.', NO_STORE_HEADERS);
  }
}
