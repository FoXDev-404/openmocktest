'use client';

import { ClsSafeAdSlot } from '@/components/ads/ClsSafeAdSlot';
import { t } from '@/lib/i18n';
import type { Lang } from '@/types/domain';

type ResultAdSlotProps = {
  lang: Lang;
  slot?: string;
  label?: string;
};

/**
 * CLS-safe AdSense slot matching design/result.html Slot #1.
 * When NEXT_PUBLIC_ADSENSE_CLIENT is unset (local dev/parity/visual tests),
 * preserves the exact 100px reserved placeholder band.
 */
export function ResultAdSlot({
  lang,
  slot = '1111111111',
  label = 'Advertisement Slot 1',
}: ResultAdSlotProps) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const showPlaceholder = process.env.NEXT_PUBLIC_SHOW_AD_PLACEHOLDER === '1';

  if (client) {
    return (
      <div className="no-print" aria-label={label}>
        <ClsSafeAdSlot slot={slot} label={t(lang, 'adLabel')} />
      </div>
    );
  }

  if (!showPlaceholder) return null;

  return (
    <div
      className="no-print my-8 w-full min-h-[100px] rounded-2xl border border-dashed border-slate-300 bg-slate-100/80 flex flex-col items-center justify-center p-4 text-center"
      aria-label={label}
    >
      <span
        className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1"
        data-i18n="adLabel"
      >
        {t(lang, 'adLabel')}
      </span>
      <div className="w-full" style={{ minHeight: '60px' }} aria-hidden="true" />
      <span className="text-[11px] text-slate-400">
        CLS-Safe Manual Responsive Ad Unit (min-height: 100px • 32px vertical buffer)
      </span>
    </div>
  );
}
