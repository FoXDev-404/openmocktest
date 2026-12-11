import { datasetSlug } from '@/lib/validators/dataset';
import { fail, NO_STORE_HEADERS, ok } from '@/server/http';
import { computeEtag, getCachedPaperBySlug } from '@/server/papers';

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

  const paper = await getCachedPaperBySlug(parsedSlug.data);
  if (!paper) {
    return fail(404, 'TEST_NOT_FOUND', 'Mock test not found.', NO_STORE_HEADERS);
  }

  const etag = computeEtag(paper);
  const headers = { ...PAPER_CACHE_HEADERS, ETag: etag };
  if (matchesEtag(request.headers.get('if-none-match'), etag)) {
    return new Response(null, { status: 304, headers });
  }

  return ok(paper, { headers });
}
