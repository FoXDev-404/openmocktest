'use client';

import Image from 'next/image';
import { useState } from 'react';
import { pageCopy } from '@/lib/i18n';
import { maxImageBytes, mediaUrl } from '@/lib/page-media';
import type { PageCard } from '@/lib/page-builder';
import type { Lang } from '@/types/domain';
import { browseImages, uploadImage } from './page-actions';

const button = 'min-h-10 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-blue-50 disabled:opacity-40';

async function encode(file: File) {
  if (file.size > 8 * 1024 * 1024 || !['image/png', 'image/webp', 'image/jpeg'].includes(file.type)) return null;
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;
    for (const limit of [1600, 1200, 900, 640, 420]) {
      const scale = Math.min(1, limit / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
      if (blob?.type === 'image/webp' && blob.size <= maxImageBytes) {
        return new File([blob], 'upload.webp', { type: 'image/webp' });
      }
    }
    return null;
  } finally { image.close(); }
}

export function ImagePicker({ lang, image, onChange }: {
  lang: Lang; image: PageCard['image']; onChange: (value: PageCard['image']) => void;
}) {
  const c = pageCopy[lang];
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [library, setLibrary] = useState<Awaited<ReturnType<typeof browseImages>>>();
  const [file, setFile] = useState<File>();
  async function browse(cursor?: string) {
    if (!cursor) setFile(undefined);
    setOpen(true); setBusy(true); setError(false);
    try {
      const result = await browseImages(cursor);
      if (!result) return setError(true);
      setLibrary({ ...result, keys: cursor && library ? [...library.keys, ...result.keys] : result.keys });
    } catch { setError(true); } finally { setBusy(false); }
  }
  async function upload() {
    if (!file || !library?.enabled) return;
    setBusy(true); setError(false);
    try {
      const encoded = await encode(file);
      const key = encoded && await uploadImage(encoded);
      if (!key) return setError(true);
      setLibrary({ ...library, keys: [key, ...library.keys] });
      setFile(undefined);
    } catch { setError(true); } finally { setBusy(false); }
  }
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      <button className={button} disabled={busy} onClick={() => open ? setOpen(false) : browse()}>{open ? c.close : c.library}</button>
      {image && <button className={button} onClick={() => onChange(undefined)}>{c.removeImage}</button>}
    </div>
    {open && <fieldset className="min-w-0 space-y-2" disabled={busy}>
      {library?.enabled && <>
        <label className="block text-xs text-slate-600">{c.uploadHint}
          <input type="file" key={library.keys.length} accept="image/png,image/jpeg,image/webp" className="mt-2 w-full"
            onChange={e => setFile(e.target.files?.[0])} />
        </label>
        <button className={button} disabled={!file} onClick={upload}>{c.upload}</button>
      </>}
      {library && !library.enabled && <p className="text-xs text-slate-600">{c.unavailable}</p>}
      {error && <p role="alert" className="text-sm text-red-800">{c.uploadError}</p>}
      <div className="grid max-h-72 grid-cols-2 gap-2 overflow-auto">
        {['site', ...(library?.keys ?? [])].map(key => {
          const src = mediaUrl(key);
          const label = key === 'site' ? c.siteImage : c.asset + ' ' + key.slice(0, 8);
          return src && <button key={key} aria-pressed={image?.key === key}
            className="rounded-xl border p-1 text-xs aria-pressed:border-blue-700"
            onClick={() => { if (image?.key !== key) onChange({ key, en: '', hi: '' }); setOpen(false); }}>
            <Image unoptimized src={src} width={180} height={100} alt="" className="h-20 w-full object-contain" />
            {label}
          </button>;
        })}
      </div>
      {library?.next && <button className={button} onClick={() => browse(library.next)}>{c.moreImages}</button>}
    </fieldset>}
  </div>;
}
