import 'server-only';
import { catalogKvKeysToInvalidate } from '@/lib/cache-keys';
import { getPublicKvNamespace, readPublicKvJson, writePublicKvJson } from '@/server/kv';
import { loadPublishedPaperFromDb } from '@/server/papers';
import type { PaperPayload } from '@/types/domain';

type KvPutOptions = { expirationTtl?: number };

declare global {
  interface CloudflareEnv {
    PUBLIC_PAPERS?: {
      get<T = PaperPayload>(key: string, type: 'json'): Promise<T | null>;
      get(key: string, type: 'text'): Promise<string | null>;
      put(key: string, value: string, options?: KvPutOptions): Promise<void>;
      delete(key: string): Promise<void>;
    };
  }
}

export { readPublicKvJson, writePublicKvJson };

function paperKey(slug: string) {
  return `paper:v1:${slug}`;
}

export async function invalidateCatalogPublication(exams: string[], papers: string[]) {
  const store = getPublicKvNamespace();
  if (!store) return;
  const keys = [...catalogKvKeysToInvalidate(exams), ...papers.map(paperKey)];
  for (let i = 0; i < keys.length; i += 8) {
    await Promise.all(keys.slice(i, i + 8).map(key => store.delete(key)));
  }
}

export async function invalidateCatalogKvCaches(hubSlugs: readonly string[]): Promise<void> {
  const store = getPublicKvNamespace();
  if (!store) return;
  const keys = catalogKvKeysToInvalidate(hubSlugs);
  await Promise.allSettled(keys.map((key) => store.delete(key)));
}

export async function readPublicPaper(slug: string): Promise<PaperPayload | null> {
  try {
    const paper = await getPublicKvNamespace()?.get<PaperPayload>(paperKey(slug), 'json');
    return paper?.test.slug === slug ? paper : null;
  } catch {
    return null;
  }
}

/**
 * Raw stored JSON for a paper, without parsing it.
 *
 * The paper API route wraps this string in its envelope directly, avoiding a
 * parse + re-stringify of ~68 KB per request — the difference between fitting
 * the Workers Free 10 ms CPU budget and not. The slug substring guard keeps
 * the previous integrity check cheaply: stored values are written with
 * `JSON.stringify`, so the test slug appears verbatim; on any mismatch the
 * caller falls back to the validated object path.
 */
export async function readPublicPaperRaw(slug: string): Promise<string | null> {
  try {
    const raw = await getPublicKvNamespace()?.get(paperKey(slug), 'text');
    if (!raw || !raw.includes(`"slug":"${slug}"`)) return null;
    return raw;
  } catch {
    return null;
  }
}

export async function refreshPublicPaper(slug: string): Promise<void> {
  const store = getPublicKvNamespace();
  if (!store) return;

  const key = paperKey(slug);
  const paper = await loadPublishedPaperFromDb(slug);
  if (paper) {
    await store.put(key, JSON.stringify(paper));
  } else {
    await store.delete(key);
  }
}
