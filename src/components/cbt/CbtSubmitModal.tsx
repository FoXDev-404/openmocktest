'use client';

import { useEffect } from 'react';

type CbtSubmitModalProps = {
  open: boolean;
  examName: string;
  answeredCount: number;
  totalQuestions: number;
  submitting: boolean;
  submitError: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirmation modal shown before finalizing and grading the live CBT session. */
export function CbtSubmitModal({
  open,
  examName,
  answeredCount,
  totalQuestions,
  submitting,
  submitError,
  onCancel,
  onConfirm,
}: CbtSubmitModalProps) {
  useEffect(() => {
    if (!open || submitting) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCancel();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onCancel]);

  const unattemptedCount = Math.max(0, totalQuestions - answeredCount);

  return (
    <div
      id="submit-confirm-modal"
      className={`fixed inset-0 z-[60] ${
        open ? 'flex' : 'hidden'
      } items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm`}
      role="dialog"
      aria-modal="true"
      aria-label="Confirm Test Submission"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl fade-in">
        <h3 className="font-display text-lg font-extrabold text-slate-900">
          {`Submit ${examName} Mock Test?`}
        </h3>
        <p id="confirm-summary-text" className="mt-2 text-xs leading-relaxed text-slate-600">
          {`You have answered ${answeredCount} out of ${totalQuestions} questions (${unattemptedCount} unattempted). Once submitted, your chapter-wise diagnostic scorecard and bilingual solutions will be generated.`}
        </p>

        {submitError ? (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            <p>{submitError}</p>
            <p className="mt-1 text-[11px] text-rose-700">
              Your answers are still saved locally on this device. Retry without losing progress.
            </p>
          </div>
        ) : null}

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            id="cancel-submit-btn"
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="min-h-[40px] rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Resume Test
          </button>
          <button
            id="confirm-submit-btn"
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="min-h-[40px] rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            {submitting ? 'Submitting…' : submitError ? 'Retry Submit' : 'Yes, Submit Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
