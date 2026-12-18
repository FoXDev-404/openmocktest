'use client';

import { useEffect, useRef } from 'react';
import { cbtCopy } from '@/lib/i18n';
import type { Lang } from '@/types/domain';

type CbtSubmitModalProps = {
  open: boolean;
  mode: 'submit' | 'exit';
  lang: Lang;
  paperLanguage?: 'en' | 'hi' | null;
  examName: string;
  answeredCount: number;
  totalQuestions: number;
  submitting: boolean;
  submitError: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirm a deliberate exit or final submission. */
export function CbtSubmitModal({
  open,
  mode,
  lang,
  paperLanguage = null,
  examName,
  answeredCount,
  totalQuestions,
  submitting,
  submitError,
  onCancel,
  onConfirm,
}: CbtSubmitModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open]);

  const copy = cbtCopy[lang];
  const exiting = mode === 'exit';
  const unattemptedCount = Math.max(0, totalQuestions - answeredCount);

  return (
    <dialog
      ref={dialogRef}
      id={exiting ? 'exit-confirm-modal' : 'submit-confirm-modal'}
      className="m-auto w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl p-0 backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm"
      aria-labelledby="cbt-confirm-title"
      aria-describedby="confirm-summary-text"
      lang={lang}
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting) onCancel();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const dialog = event.currentTarget;
        const buttons = dialog.querySelectorAll<HTMLButtonElement>('button:enabled');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        const active = document.activeElement;
        if (!first || !last) {
          event.preventDefault();
          return;
        }
        if (active === dialog || (event.shiftKey ? active === first : active === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
    >
      <div className="w-full max-w-md site-dialog p-6 fade-in">
        <h3 id="cbt-confirm-title" className="font-display text-lg font-extrabold text-slate-900">
          {exiting ? copy.exitTitle : lang === 'hi' ? `क्या ${examName} परीक्षा जमा करें?` : `Submit ${examName} Mock Test?`}
        </h3>
        <p id="confirm-summary-text" className="mt-2 text-xs leading-relaxed text-slate-600">
          {exiting
            ? copy.exitDetail
            : lang === 'hi'
              ? `आपने ${totalQuestions} में से ${answeredCount} प्रश्नों के उत्तर दिए हैं। ${unattemptedCount} प्रश्न अनुत्तरित हैं। जमा करने पर आपका स्कोरकार्ड और ${paperLanguage === null ? 'द्विभाषी ' : ''}समाधान दिखेगा।`
              : `You have answered ${answeredCount} out of ${totalQuestions} questions (${unattemptedCount} unattempted). Once submitted, your chapter-wise diagnostic scorecard and ${paperLanguage === null ? 'bilingual solutions' : 'detailed solutions'} will be generated.`}
        </p>

        {submitError ? (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            <p>{submitError}</p>
            <p className="mt-1 text-[11px] text-rose-700">
              {copy.savedError}
            </p>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button
            ref={cancelRef}
            id={exiting ? 'cancel-exit-btn' : 'cancel-submit-btn'}
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {copy.resume}
          </button>
          <button
            id={exiting ? 'confirm-exit-btn' : 'confirm-submit-btn'}
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="min-h-[44px] rounded-xl bg-emerald-700 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            {exiting ? copy.confirmExit : submitting ? copy.submitting : submitError ? copy.retrySubmit : copy.confirmSubmit}
          </button>
        </div>
      </div>
    </dialog>
  );
}
