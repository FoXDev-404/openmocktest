import 'server-only';
import { randomUUID } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { z } from 'zod';
import { maxImageBytes, mediaKey, mediaUrl, storageFrame } from '@/lib/page-media';
import type { Layout } from '@/lib/page-builder';

type Bucket = {
  list(options: { prefix: string; cursor?: string; limit: number }): Promise<{
    objects: { key: string }[]; truncated: boolean; cursor?: string;
  }>;
  head(key: string): Promise<unknown>;
  put(key: string, value: ArrayBuffer, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
};
function bucket(): Bucket | undefined {
  try {
    return (getCloudflareContext().env as CloudflareEnv & { CMS_IMAGES?: Bucket }).CMS_IMAGES;
  } catch { return undefined; }
}
const path = (key: string) => 'cms/' + key + '.webp';

export async function imagesAvailable(layout: Layout) {
  const keys = new Set(layout.blocks.flatMap(b => b.type === 'card' && b.image && b.image.key !== 'site' ? [b.image.key] : []));
  if (!keys.size) return true;
  const store = bucket();
  if (!store) return false;
  const checks = await Promise.all([...keys].map(key => mediaUrl(key) && store.head(path(key))));
  return checks.every(Boolean);
}

export async function imageLibrary(input: unknown) {
  const cursor = z.string().max(2048).optional().parse(input);
  const store = bucket();
  if (!store || !mediaUrl(randomUUID())) return { enabled: false, keys: [], next: undefined };
  const result = await store.list({ prefix: 'cms/', cursor, limit: 24 });
  const keys = result.objects.flatMap(({ key }) => {
    const id = key.slice(4, -5);
    return key === path(id) && id !== 'site' && mediaKey.safeParse(id).success ? [id] : [];
  });
  return { enabled: true, keys, next: result.truncated ? result.cursor : undefined };
}

export async function storeImage(input: unknown) {
  const parsed = z.file().mime('image/webp').max(maxImageBytes).safeParse(input);
  if (!parsed.success) return null;
  const store = bucket();
  const id = randomUUID();
  if (!store || !mediaUrl(id)) return null;
  const bytes = storageFrame(await parsed.data.arrayBuffer());
  if (!bytes) return null;
  const saved = await store.put(path(id), bytes, { httpMetadata: { contentType: 'image/webp' } });
  return saved ? id : null;
}
