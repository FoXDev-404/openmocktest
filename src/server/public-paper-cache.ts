import 'server-only';
import { getPublicKvNamespace, readPublicKvJson, writePublicKvJson } from '@/server/kv';
import { loadPublishedPaperFromDb } from '@/server/papers';
import type { PaperPayload } from '@/types/domain';

type KvPutOptions = { expirationTtl?: number };

declare global {
  interface CloudflareEnv {
    PUBLIC_PAPERS?: {
      get<T = PaperPayload>(key: string, type: 'json'): Promise<T | null>;
      put(key: string, value: string, options?: KvPutOptions): Promise<void>;
      delete(key: string): Promise<void>;
    };
  }
}

export { readPublicKvJson, writePublicKvJson };

function paperKey(slug: string) {
  return `paper:v1:${slug}`;
}

export async function invalidateCatalogKvCaches(hubSlugs: readonly string[]): Promise<void> {
  const store = getPublicKvNamespace();
  if (!store) return;
  const keys = [
    'practice:v1',
    'practice:v2',
    'exam-counts:v1',
    'exam-counts:v2',
    ...hubSlugs.flatMap((slug) => [
      `catalog:v1:${slug}`,
      `catalog:v2:${slug}`,
      `chapters:v1:${slug}`,
      `chapters:v2:${slug}`,
    ]),
  ];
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
