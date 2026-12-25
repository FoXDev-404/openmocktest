'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { confirmDialogCopy } from '@/lib/i18n';
import type { Lang } from '@/types/domain';

export interface ConfirmDialogOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

export interface ConfirmDialogProps {
  open: boolean;
  lang?: Lang;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const dialogButton =
  'inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2 text-sm font-bold transition-colors disabled:opacity-50';

export function ConfirmDialog({
  open,
  lang = 'en',
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const c = confirmDialogCopy[lang];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const titleId = `${id}-title`;
  const descId = `${id}-desc`;

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    if (typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    }
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      if (dialog.open) dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  const confirmClass =
    tone === 'danger'
      ? `${dialogButton} bg-rose-700 text-white hover:bg-rose-800`
      : `site-button ${dialogButton}`;

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl p-0 backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm"
    >
      <div className="site-dialog space-y-4 p-6">
        <h2
          ref={titleRef}
          id={titleId}
          tabIndex={-1}
          className="text-lg font-extrabold text-slate-900 outline-none"
        >
          {title ?? c.title}
        </h2>
        <p id={descId} className="text-sm leading-relaxed text-slate-700">
          {message}
        </p>
        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className={`site-button-secondary ${dialogButton}`}
          >
            {cancelLabel ?? c.cancel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={confirmClass}
          >
            {confirmLabel ?? c.confirm}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function useConfirmDialog(lang: Lang = 'en') {
  const [options, setOptions] = useState<ConfirmDialogOptions | null>(null);
  const resolverRef = useRef<((confirmed: boolean) => void) | null>(null);

  const settle = useCallback((confirmed: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOptions(null);
    resolve?.(confirmed);
  }, []);

  useEffect(() => {
    return () => {
      resolverRef.current?.(false);
      resolverRef.current = null;
    };
  }, []);

  const confirm = useCallback((nextOptions: ConfirmDialogOptions): Promise<boolean> => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setOptions(nextOptions);
    });
  }, []);

  const dialog = (
    <ConfirmDialog
      open={options !== null}
      lang={lang}
      title={options?.title}
      message={options?.message ?? ''}
      confirmLabel={options?.confirmLabel}
      cancelLabel={options?.cancelLabel}
      tone={options?.tone ?? 'danger'}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  );

  return { confirm, dialog };
}
