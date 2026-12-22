import { z } from 'zod';
import { DEFAULT_OG_IMAGE } from '@/config/site';

export const maxImageBytes = 60 * 1024;
export const mediaKey = z.union([z.literal('site'), z.uuid()]);
export const cardImage = z.strictObject({
  key: mediaKey, en: z.string().trim().max(160), hi: z.string().trim().max(160),
});

export function mediaUrl(key: string) {
  if (key === 'site') return DEFAULT_OG_IMAGE;
  const base = process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL;
  if (!base || !URL.canParse(base) || !mediaKey.safeParse(key).success) return null;
  const url = new URL(base);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
  return base.replace(/\/+$/, '') + '/cms/' + key + '.webp';
}

// Only the single opaque VP8 frame is eligible for storage.
export function validFrame(bytes: Uint8Array) {
  if (bytes.length < 30 || bytes.length > maxImageBytes) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = view.getUint32(16, true);
  const width = view.getUint16(26, true) & 0x3fff;
  const height = view.getUint16(28, true) & 0x3fff;
  return view.getUint32(0) === 0x52494646 && view.getUint32(4, true) === bytes.length - 8 &&
    view.getUint32(8) === 0x57454250 && view.getUint32(12) === 0x56503820 &&
    size > 10 && size + (size % 2) + 20 === bytes.length && (view.getUint8(20) & 1) === 0 &&
    bytes[23] === 0x9d && bytes[24] === 1 && bytes[25] === 0x2a &&
    width > 0 && height > 0 && width <= 1600 && height <= 1600;
}

// Chromium's canvas encoder can wrap the frame in VP8X with an sRGB profile.
// Strip only that exact wrapper. Reject animation, alpha and other chunks.
export function storageFrame(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  if (validFrame(bytes)) return buffer;
  if (bytes.length < 48 || bytes.length > maxImageBytes) return null;
  const view = new DataView(buffer);
  if (view.getUint32(0) !== 0x52494646 || view.getUint32(4, true) !== bytes.length - 8 ||
      view.getUint32(8) !== 0x57454250 || view.getUint32(12) !== 0x56503858 ||
      view.getUint32(16, true) !== 10 || view.getUint32(20) !== 0x20000000 ||
      view.getUint32(30) !== 0x49434350) return null;
  const profileLength = view.getUint32(34, true);
  const offset = 38 + profileLength + (profileLength % 2);
  if (!profileLength || offset + 18 > bytes.length) return null;
  const frame = new Uint8Array(12 + bytes.length - offset);
  frame.set(bytes.subarray(0, 12));
  frame.set(bytes.subarray(offset), 12);
  new DataView(frame.buffer).setUint32(4, frame.length - 8, true);
  return validFrame(frame) ? frame.buffer : null;
}
