import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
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

function paperStore() {
  try {
    return getCloudflareContext().env.PUBLIC_PAPERS;
  } catch {
    // Next.js outside the Worker reads from Postgres.
    return undefined;
  }
}

function paperKey(slug: string) {
  return `paper:v1:${slug}`;
}

export async function readPublicKvJson<T>(key: string): Promise<T | null> {
  try {
    const value = await paperStore()?.get<T>(key, 'json');
    return value ?? null;
  } catch {
    return null;
  }
}

export async function writePublicKvJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
  try {
    const store = paperStore();
    if (!store) return;
    const options = ttlSeconds && ttlSeconds >= 60 ? { expirationTtl: ttlSeconds } : undefined;
    await store.put(key, JSON.stringify(value), options);
  } catch {
    // Cache writes are best-effort; Postgres stays authoritative.
  }
}

export async function invalidateCatalogKvCaches(hubSlugs: readonly string[]): Promise<void> {
  const store = paperStore();
  if (!store) return;
  const keys = [
    'practice:v1',
    'exam-counts:v1',
    ...hubSlugs.flatMap((slug) => [`catalog:v1:${slug}`, `chapters:v1:${slug}`]),
  ];
  await Promise.allSettled(keys.map((key) => store.delete(key)));
}

export async function readPublicPaper(slug: string): Promise<PaperPayload | null> {
  try {
    const paper = await paperStore()?.get<PaperPayload>(paperKey(slug), 'json');
    return paper?.test.slug === slug ? paper : null;
  } catch {
    return null;
  }
}

export async function refreshPublicPaper(slug: string): Promise<void> {
  const store = paperStore();
  if (!store) return;

  const key = paperKey(slug);
  const paper = await loadPublishedPaperFromDb(slug);
  if (paper) {
    await store.put(key, JSON.stringify(paper));
  } else {
    await store.delete(key);
  }
}
