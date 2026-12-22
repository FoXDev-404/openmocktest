import { afterEach, describe, expect, it, vi } from 'vitest';
import { complete, initialLayout, layout, type PageCard } from '@/lib/page-builder';
import { maxImageBytes, mediaUrl, storageFrame, validFrame } from '@/lib/page-media';
import { imageLibrary, imagesAvailable, storeImage } from '@/server/page-media';
import { browseImages, uploadImage } from '@/app/admin/page-actions';

const staff = vi.hoisted(() => ({ auth: vi.fn(), role: vi.fn() }));
vi.mock('@/server/auth', () => ({ requireUser: staff.auth }));
vi.mock('@/server/http', () => ({ withDb: (fn: () => unknown) => fn(), MAX_BODY_BYTES: 65536 }));
vi.mock('@/server/page-builder', () => ({ layoutStaff: staff.role }));
const bucket = vi.hoisted(() => ({ put: vi.fn(), head: vi.fn(), list: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: () => ({ env: { CMS_IMAGES: bucket } }) }));
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

const card: PageCard = { id: crypto.randomUUID(), type: 'card', expandable: true, tone: 'blue',
  centered: false, destination: 'none', image: { key: 'site', en: 'Cover', hi: 'कवर' },
  en: { title: 'When?', body: 'Today', button: '' }, hi: { title: 'कब?', body: 'आज', button: '' } };
const frame = Uint8Array.from(Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64'));

describe('CMS media and practice pages', () => {
  it('strips a browser color profile without allowing animation or extra chunks', () => {
    const wrapped = new Uint8Array(42 + frame.length - 12);
    wrapped.set(frame.subarray(0, 12));
    new DataView(wrapped.buffer).setUint32(4, wrapped.length - 8, true);
    wrapped.set([86, 80, 56, 88, 10, 0, 0, 0, 32], 12);
    wrapped.set([73, 67, 67, 80, 4, 0, 0, 0], 30);
    wrapped.set(frame.subarray(12), 42);
    expect(storageFrame(wrapped.buffer)).toEqual(frame.buffer);
    wrapped[20] = 34;
    expect(storageFrame(wrapped.buffer)).toBeNull();
    wrapped[20] = 32;
    wrapped[34] = 255;
    expect(storageFrame(wrapped.buffer)).toBeNull();
  });
  it('checks the session and editing role before accessing the bucket', async () => {
    vi.stubEnv('NEXT_PUBLIC_R2_PUBLIC_BASE_URL', 'https://images.example.org');
    const file = new File([frame], 'test.webp', { type: 'image/webp' });
    staff.auth.mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true, user: { id: 'editor' } });
    expect(await uploadImage(file)).toBeNull();
    expect(staff.role).not.toHaveBeenCalled();
    for (const role of ['admin', 'reviewer', 'question_manager', undefined]) {
      staff.role.mockResolvedValue(role);
      expect(await browseImages()).toBeNull();
      expect(await uploadImage(file)).toBeNull();
    }
    expect(bucket.list).not.toHaveBeenCalled();
    expect(bucket.put).not.toHaveBeenCalled();
    bucket.put.mockResolvedValue({});
    for (const role of ['content_editor', 'super_admin']) {
      staff.role.mockResolvedValue(role);
      expect(await uploadImage(file)).toBeTruthy();
    }
    expect(bucket.put).toHaveBeenCalledTimes(2);
  });
  it('keeps widgets and requires both answers and image descriptions', () => {
    const value = initialLayout('dailyQuiz');
    value.blocks.unshift(card);
    expect(complete(layout.parse(value))).toBe(true);
    expect(layout.safeParse({ ...value, page: 'typingTool' }).success).toBe(false);
    expect(layout.safeParse({ ...value, blocks: value.blocks.slice(1, 2) }).success).toBe(false);
    expect(complete({ ...value, blocks: [{ ...card, image: { key: 'site', en: 'Cover', hi: ' ' } }] })).toBe(false);
    expect(complete({ ...value, blocks: [{ ...card, en: { ...card.en, body: '' }, hi: { ...card.hi, body: '' } }] })).toBe(false);
    expect(layout.safeParse({ ...value, blocks: [...value.blocks.slice(1),
      { ...card, image: { key: 'https://example.org/x.svg', en: 'Cover', hi: 'कवर' } }] }).success).toBe(false);
  });
  it('rejects unsafe locations, unsupported bytes, oversized and truncated files', async () => {
    vi.stubEnv('NEXT_PUBLIC_R2_PUBLIC_BASE_URL', 'http://example.org');
    expect(mediaUrl(crypto.randomUUID())).toBeNull();
    expect(mediaUrl('site')).toBe('/og-image.png');
    vi.stubEnv('NEXT_PUBLIC_R2_PUBLIC_BASE_URL', 'https://images.example.org');
    expect(mediaUrl('../x')).toBeNull();
    expect(validFrame(frame.slice(1))).toBe(false);
    expect(validFrame(new Uint8Array(maxImageBytes + 1))).toBe(false);
    expect(await storeImage(new File(['<svg/>'], 'test.webp', { type: 'image/webp' }))).toBeNull();
    expect(await storeImage(new File([frame], 'test.gif', { type: 'image/gif' }))).toBeNull();
    expect(bucket.put).not.toHaveBeenCalled();
  });
  it('writes a unique object, checks references and filters library entries', async () => {
    vi.stubEnv('NEXT_PUBLIC_R2_PUBLIC_BASE_URL', 'https://images.example.org/');
    bucket.put.mockResolvedValue({});
    const key = await storeImage(new File([frame], 'original.webp', { type: 'image/webp' }));
    if (!key) throw new Error('Missing object key');
    const path = 'cms/' + key + '.webp';
    expect(mediaUrl(key)).toBe('https://images.example.org/' + path);
    expect(bucket.put).toHaveBeenCalledWith(path, expect.any(ArrayBuffer), { httpMetadata: { contentType: 'image/webp' } });
    bucket.list.mockResolvedValue({ objects: [{ key: path }, { key: 'cms/site.webp' }, { key: 'outside.webp' }], truncated: true, cursor: 'next' });
    expect(await imageLibrary(undefined)).toEqual({ enabled: true, keys: [key], next: 'next' });
    const value = initialLayout('typingTool');
    value.blocks.unshift({ ...card, image: { key, en: 'Cover', hi: 'कवर' } });
    bucket.head.mockResolvedValueOnce(null).mockResolvedValueOnce({});
    expect(await imagesAvailable(value)).toBe(false);
    expect(await imagesAvailable(value)).toBe(true);
  });
});
