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
