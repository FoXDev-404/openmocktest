'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { RichText } from '@/components/RichText';
import { API_ROUTES } from '@/config/routes';
import {
  bookmarkSubjectLabel,
  bookmarkTestTitle,
  type ClientBookmark,
} from '@/lib/bookmark-table';
import { dashboardCopy } from '@/lib/i18n';
import type { Lang } from '@/types/domain';

const field = 'block w-full mt-1.5 site-field p-2.5 font-normal';
const dialogButton = 'inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-bold disabled:opacity-50';

function isOkBody(body: unknown): boolean {
  return typeof body === 'object' && body !== null && 'ok' in body && body.ok === true;
}

export function BookmarkDialog({
  item,
  lang,
  onClose,
  onChanged,
}: {
  item: ClientBookmark;
  lang: Lang;
  onClose: () => void;
  onChanged: () => void;
}) {
  const router = useRouter();
  const c = dashboardCopy[lang];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [note, setNote] = useState(item.note ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<'saved' | 'error' | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      if (dialog.open) dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  const q = item.question;
  const hi = lang === 'hi' && Boolean(q?.textHi);
  const passage = hi ? (q?.passageHi ?? q?.passageEn) : (q?.passageEn ?? q?.passageHi);
  const questionText = hi ? (q?.textHi ?? q?.textEn) : (q?.textEn ?? q?.textHi);
  const options = (hi ? (q?.optionsHi ?? q?.optionsEn) : (q?.optionsEn ?? q?.optionsHi)) ?? [];
  const subject = bookmarkSubjectLabel(item, lang);
  const testTitle = bookmarkTestTitle(item, lang);

  async function saveNote() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(API_ROUTES.bookmarks, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: item.question_id, note: note || null }),
      });
      if (!response.ok || !isOkBody(await response.json())) throw new Error();
      setMessage('saved');
      router.refresh();
    } catch {
      setMessage('error');
    } finally {
      setBusy(false);
    }
  }

  async function removeBookmark() {
    setBusy(true);
    setMessage(null);
    try {
      const url = `${API_ROUTES.bookmarks}?questionId=${encodeURIComponent(item.question_id)}`;
      const response = await fetch(url, { method: 'DELETE' });
      if (!response.ok || !isOkBody(await response.json())) throw new Error();
      onChanged();
      onClose();
    } catch {
      setMessage('error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="bookmark-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bookmark-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl overflow-auto rounded-2xl p-0 backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm"
    >
      <div className="site-dialog space-y-4 p-6">
        <h2
          ref={titleRef}
          id="bookmark-dialog-title"
          tabIndex={-1}
          className="text-lg font-extrabold text-slate-900 outline-none"
        >
          {c.bookmarkPreview}
        </h2>
        {item.paper && (
          <p className="text-xs font-semibold text-slate-600">
            {`Q. ${item.paper.qNo}`}
            {subject ? ` · ${subject}` : ''}
            {testTitle ? ` · ${testTitle}` : ''}
          </p>
        )}
        {passage && <RichText html={passage} className="text-sm text-slate-700" />}
        {questionText ? (
          <RichText html={questionText} questionProse className="font-bold" />
        ) : (
          <p className="text-slate-600">{c.missing}</p>
        )}
        {q?.imageUrl && (
          <Image
            unoptimized
            width={480}
            height={270}
            className="h-auto max-w-full"
            src={q.imageUrl}
            alt={c.image}
          />
        )}
        {options.length > 0 && (
          <ol className="list-decimal space-y-2 pl-6">
            {options.map((option, index) => (
              <li key={index}>
                <RichText html={option} questionProse />
              </li>
            ))}
          </ol>
        )}
        <form
          className="space-y-3 border-t border-slate-100 pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveNote();
          }}
        >
          <label className="block text-sm font-bold text-slate-800">
            {c.note}
            <textarea
              name="note"
              maxLength={500}
              className={field}
              value={note}
              disabled={busy}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="submit" disabled={busy} className={`site-button ${dialogButton}`}>
              {c.save}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void removeBookmark()}
              className="min-h-[44px] rounded-xl border border-site-danger-border px-4 text-sm font-bold text-site-danger-text hover:bg-site-danger-surface-hover disabled:opacity-50"
            >
              {c.removeBookmark}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className={`site-button-secondary ${dialogButton}`}
            >
              {c.close}
            </button>
            <span role="status" className="text-sm font-semibold text-emerald-700">
              {message === 'saved' ? c.saved : ''}
            </span>
            {message === 'error' && (
              <span role="alert" className="text-sm font-semibold text-rose-700">
                {c.error}
              </span>
            )}
          </div>
        </form>
      </div>
    </dialog>
  );
}
