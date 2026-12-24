'use client';

import type { ReactNode } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Lock,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { PaletteStatus } from '@/lib/cbt';
import { statusIndicatorCopy } from '@/lib/i18n';
import type { Lang } from '@/types/domain';

export type CbtPaletteVisualSpec = {
  icon: LucideIcon;
  iconName: string;
  surfaceClass: string;
  shapeClass: string;
};

/**
 * Single source of truth for the 5-state CBT question palette visual language.
 * Every state pairs color with a distinct shape, border pattern, and lucide-react icon
 * so states remain distinguishable in grayscale and forced-colors mode (WCAG 2.2 SC 1.4.1).
 */
export const CBT_PALETTE_VISUALS: Readonly<Record<PaletteStatus, CbtPaletteVisualSpec>> = {
  answered: {
    icon: Check,
    iconName: 'check',
    surfaceClass: 'border border-emerald-800 bg-[var(--status-success-bg)] text-white',
    shapeClass: 'rounded-lg',
  },
  not_answered: {
    icon: X,
    iconName: 'x',
    surfaceClass: 'border-2 border-dashed border-rose-950/60 bg-[var(--status-danger-bg)] text-white',
    shapeClass: 'rounded-lg',
  },
  not_visited: {
    icon: Circle,
    iconName: 'circle',
    surfaceClass: 'border border-dotted border-[var(--site-control-border)] bg-white text-slate-700',
    shapeClass: 'rounded-lg',
  },
  marked: {
    icon: Bookmark,
    iconName: 'bookmark',
    surfaceClass: 'border-2 border-violet-950/50 bg-violet-600 text-white',
    shapeClass: 'rounded-full',
  },
  answered_marked: {
    icon: BookmarkCheck,
    iconName: 'bookmark-check',
    surfaceClass: 'border-2 border-emerald-200 bg-violet-600 text-white ring-2 ring-emerald-400',
    shapeClass: 'rounded-full',
  },
};

export function cbtPaletteSurfaceClass(status: PaletteStatus, isCurrent = false): string {
  const spec = CBT_PALETTE_VISUALS[status];
  return `min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 py-1 text-xs font-bold leading-none ${spec.shapeClass} ${spec.surfaceClass}${
    isCurrent ? ' outline outline-2 outline-offset-1 outline-amber-500' : ''
  }`;
}

export function CbtPaletteMarker({
  status,
  value,
  size = 'legend',
  id,
}: {
  status: PaletteStatus;
  value: number | string;
  size?: 'legend' | 'tile';
  id?: string;
}) {
  const spec = CBT_PALETTE_VISUALS[status];
  const Icon = spec.icon;

  if (size === 'tile') {
    return (
      <>
        <span className="leading-none">{value}</span>
        <Icon
          aria-hidden="true"
          data-status-icon={spec.iconName}
          className="h-3 w-3 shrink-0"
          strokeWidth={2.5}
        />
      </>
    );
  }

  return (
    <span
      id={id}
      data-palette-status={status}
      className={`inline-flex h-6 min-w-[2.5rem] shrink-0 items-center justify-center gap-1 px-1.5 text-[11px] font-bold leading-none ${spec.shapeClass} ${spec.surfaceClass}`}
    >
      <Icon
        aria-hidden="true"
        data-status-icon={spec.iconName}
        className="h-3 w-3 shrink-0"
        strokeWidth={2.5}
      />
      <span>{value}</span>
    </span>
  );
}

export type AnswerStatus = 'correct' | 'incorrect';

export function AnswerStatusBadge({
  status,
  lang,
  className = '',
}: {
  status: AnswerStatus;
  lang: Lang;
  className?: string;
}) {
  const copy = statusIndicatorCopy[lang];
  const isCorrect = status === 'correct';
  const Icon = isCorrect ? CheckCircle2 : XCircle;
  const label = isCorrect ? copy.correct : copy.incorrect;
  const toneClass = isCorrect
    ? 'border border-emerald-600/40 bg-emerald-100 text-emerald-900'
    : 'border border-dashed border-rose-600/50 bg-rose-100 text-rose-900';

  return (
    <span
      data-answer-status={status}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold leading-tight ${toneClass} ${className}`.trim()}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
      <span>{label}</span>
    </span>
  );
}

export type LiveStatusTone = 'success' | 'warning' | 'neutral';

const LIVE_TONE_CLASSES: Readonly<Record<LiveStatusTone, string>> = {
  success: 'bg-emerald-50 border-emerald-300 text-emerald-950',
  warning: 'bg-amber-50 border-amber-300 text-amber-950',
  neutral: 'bg-slate-50 border-slate-200 text-slate-800',
};

/**
 * Persistent polite live region (WCAG 2.2 SC 4.1.3 / Technique ARIA22).
 * Stays mounted in the DOM when inactive using `sr-only` (never `display: none`)
 * so screen readers reliably announce dynamic status updates.
 */
export function LiveStatusRegion({
  id,
  active,
  tone = 'neutral',
  className = '',
  children,
}: {
  id?: string;
  active: boolean;
  tone?: LiveStatusTone;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      id={id}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={
        active
          ? `mt-4 p-3 rounded-xl text-xs leading-relaxed border ${LIVE_TONE_CLASSES[tone]} ${className}`.trim()
          : 'sr-only'
      }
    >
      {active ? children : null}
    </div>
  );
}

export function PaperPreviewStatusTile({
  questionNumber,
  questionLabel,
  answered,
  current,
  lang,
  onClick,
}: {
  questionNumber: number;
  questionLabel: string;
  answered: boolean;
  current: boolean;
  lang: Lang;
  onClick: () => void;
}) {
  const statusCopy = statusIndicatorCopy[lang];
  const statusText = answered ? statusCopy.answered : statusCopy.unanswered;
  const Icon = answered ? Check : Circle;
  const toneClass = current
    ? 'border-blue-800 bg-blue-700 text-white'
    : answered
      ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
      : 'border-dashed border-slate-300 bg-white text-slate-700';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={current ? 'step' : undefined}
      aria-label={`${questionLabel} ${questionNumber}, ${statusText}`}
      data-preview-status={answered ? 'answered' : 'unanswered'}
      className={`inline-flex min-h-10 min-w-10 flex-col items-center justify-center gap-0.5 rounded-lg border px-1.5 py-1 text-xs font-bold leading-none ${toneClass}`}
    >
      <span>{questionNumber}</span>
      <Icon
        aria-hidden="true"
        data-status-icon={answered ? 'check' : 'circle'}
        className="h-3 w-3 shrink-0"
        strokeWidth={2.5}
      />
    </button>
  );
}

export type CalendarDayStatus = 'scheduled' | 'pending' | 'past' | 'empty';

type CalendarDayVisualSpec = {
  icon: LucideIcon;
  iconName: string;
  surfaceClass: string;
};

const CALENDAR_DAY_VISUALS: Readonly<Record<CalendarDayStatus, CalendarDayVisualSpec>> = {
  scheduled: {
    icon: Check,
    iconName: 'check',
    surfaceClass: 'border-emerald-500 bg-emerald-50 text-emerald-900',
  },
  pending: {
    icon: Clock,
    iconName: 'clock',
    surfaceClass: 'border-dashed border-amber-500 bg-amber-50 text-amber-900',
  },
  past: {
    icon: Lock,
    iconName: 'lock',
    surfaceClass: 'border-slate-200 bg-slate-50 text-slate-600',
  },
  empty: {
    icon: Circle,
    iconName: 'circle',
    surfaceClass: 'border-dotted border-slate-300 bg-white text-slate-700',
  },
};

export function calendarDaySurfaceClass(status: CalendarDayStatus, selected: boolean): string {
  const base = 'min-h-11 min-w-0 flex flex-col items-center justify-center gap-0.5 rounded-lg border p-1 font-semibold';
  if (selected) {
    return `${base} border-blue-700 bg-blue-700 text-white`;
  }
  return `${base} ${CALENDAR_DAY_VISUALS[status].surfaceClass}`;
}

export function CalendarStatusCue({
  status,
  label,
}: {
  status: CalendarDayStatus;
  label: string;
}) {
  const spec = CALENDAR_DAY_VISUALS[status];
  const Icon = spec.icon;

  return (
    <span
      data-calendar-status={status}
      className="inline-flex items-center justify-center gap-1 leading-tight"
    >
      <Icon
        aria-hidden="true"
        data-status-icon={spec.iconName}
        className="h-3 w-3 shrink-0"
        strokeWidth={2.5}
      />
      <span className="hidden break-words lg:inline">{label}</span>
    </span>
  );
}
