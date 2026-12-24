import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export function getPublicKvNamespace() {
  try {
    return getCloudflareContext().env.PUBLIC_PAPERS;
  } catch {
    return undefined;
  }
}

export async function readPublicKvJson<T>(key: string): Promise<T | null> {
  try {
    const value = await getPublicKvNamespace()?.get<T>(key, 'json');
    return value ?? null;
  } catch {
    return null;
  }
}

export async function writePublicKvJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
  try {
    const store = getPublicKvNamespace();
    if (!store) return;
    const options = ttlSeconds && ttlSeconds >= 60 ? { expirationTtl: ttlSeconds } : undefined;
    await store.put(key, JSON.stringify(value), options);
  } catch {
    // Cache writes are best-effort; Postgres stays authoritative.
  }
}

export async function deletePublicKvKey(key: string): Promise<void> {
  try {
    const store = getPublicKvNamespace();
    if (!store) return;
    await store.delete(key);
  } catch {
    // Cache invalidation is best-effort; Postgres stays authoritative.
  }
}
