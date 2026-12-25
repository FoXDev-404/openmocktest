'use client';

import { AlertCircle, CheckCircle2 } from 'lucide-react';

export type FeedbackTone = 'success' | 'error' | 'info';

export interface FormFeedbackProps {
  tone?: FeedbackTone;
  message?: string | null;
  variant?: 'inline' | 'banner';
  as?: 'p' | 'span';
  reserveSpace?: boolean;
  className?: string;
}

function joinClasses(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function FormFeedback({
  tone = 'info',
  message,
  variant = 'inline',
  as = 'p',
  reserveSpace = false,
  className,
}: FormFeedbackProps) {
  const text = message?.trim() ?? '';

  if (variant === 'banner') {
    if (!text) return null;
    if (tone === 'error') {
      return (
        <div
          role="alert"
          className={joinClasses(
            'flex w-full items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700',
            className,
          )}
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{text}</span>
        </div>
      );
    }
    if (tone === 'success') {
      return (
        <div
          role="status"
          className={joinClasses(
            'flex w-full items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700',
            className,
          )}
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{text}</span>
        </div>
      );
    }
    return (
      <div
        role="status"
        className={joinClasses(
          'flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700',
          className,
        )}
      >
        <span>{text}</span>
      </div>
    );
  }

  const Tag = as;
  const toneClass =
    tone === 'error'
      ? 'text-rose-700'
      : tone === 'success'
        ? 'text-emerald-700'
        : 'text-slate-700';

  if (!text) {
    if (!reserveSpace) {
      return <Tag role="status" className={joinClasses('text-sm font-semibold', toneClass, className)} />;
    }
    return (
      <Tag
        role="status"
        className={joinClasses('min-h-[1.25rem] text-sm font-semibold', toneClass, className)}
      />
    );
  }

  return (
    <Tag
      role={tone === 'error' ? 'alert' : 'status'}
      className={joinClasses(
        reserveSpace && 'min-h-[1.25rem]',
        'text-sm font-semibold',
        toneClass,
        className,
      )}
    >
      {text}
    </Tag>
  );
}
