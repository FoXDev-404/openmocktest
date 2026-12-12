import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { loadPublishedPaperFromDb } from '@/server/papers';
import type { PaperPayload } from '@/types/domain';

declare global {
  interface CloudflareEnv {
    PUBLIC_PAPERS?: {
      get(key: string, type: 'json'): Promise<PaperPayload | null>;
      put(key: string, value: string): Promise<void>;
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

export async function readPublicPaper(slug: string): Promise<PaperPayload | null> {
  try {
    const paper = await paperStore()?.get(paperKey(slug), 'json');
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
