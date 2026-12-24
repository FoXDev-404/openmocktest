import { z } from 'zod';

export type HistoryDirection = 'after' | 'before';

export type AttemptHistoryCursor = {
  submittedAt: string;
  attemptNo: number;
  id: string;
};

export type ResolvedHistoryCursor = {
  direction: HistoryDirection;
  cursor: AttemptHistoryCursor;
};

export type HistoryPagination = {
  prevHref: string | null;
  nextHref: string | null;
};

export type RawCursorParams = {
  after?: string | string[];
  before?: string | string[];
};

const cursorPayloadSchema = z.object({
  s: z.iso.datetime({ offset: true }),
  a: z.number().int().min(1).max(32767),
  i: z.uuid(),
});

function firstParam(value: string | string[] | undefined): string | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate && candidate.trim().length > 0 ? candidate.trim() : null;
}

export function encodeAttemptCursor(cursor: AttemptHistoryCursor): string {
  const payload = JSON.stringify({
    s: cursor.submittedAt,
    a: cursor.attemptNo,
    i: cursor.id,
  });
  return Buffer.from(payload, 'utf8').toString('base64url');
}

export function decodeAttemptCursor(raw: string | null | undefined): AttemptHistoryCursor | null {
  if (!raw || raw.length > 256) return null;
  try {
    const json: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    const parsed = cursorPayloadSchema.safeParse(json);
    if (!parsed.success) return null;
    return {
      submittedAt: parsed.data.s,
      attemptNo: parsed.data.a,
      id: parsed.data.i,
    };
  } catch {
    return null;
  }
}

export function resolveHistoryCursor(params?: RawCursorParams): ResolvedHistoryCursor | null {
  if (!params) return null;
  const afterRaw = firstParam(params.after);
  if (afterRaw) {
    const cursor = decodeAttemptCursor(afterRaw);
    if (cursor) return { direction: 'after', cursor };
  }
  const beforeRaw = firstParam(params.before);
  if (beforeRaw) {
    const cursor = decodeAttemptCursor(beforeRaw);
    if (cursor) return { direction: 'before', cursor };
  }
  return null;
}

export function buildHistoryPageHref(
  baseHref: string,
  direction: HistoryDirection,
  cursor: AttemptHistoryCursor,
): string {
  const [pathname = baseHref, existingQuery] = baseHref.split('?');
  const search = new URLSearchParams(existingQuery ?? '');
  search.delete('after');
  search.delete('before');
  search.set(direction, encodeAttemptCursor(cursor));
  const query = search.toString();
  return query ? `${pathname}?${query}` : pathname;
}
