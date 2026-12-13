'use client';

import { ClsSafeAdSlot } from '@/components/ads/ClsSafeAdSlot';

type HomeAdSlotProps = {
  slot: string;
  paddingClass: string;
};

/**
 * Home ad slot. Without an AdSense client (local dev, CI, parity runs) it
 * renders the mockup's reserved-space placeholder so layout never shifts.
 */
export function HomeAdSlot({ slot, paddingClass }: HomeAdSlotProps) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const showPlaceholder = process.env.NEXT_PUBLIC_SHOW_AD_PLACEHOLDER === '1';

  if (!client && !showPlaceholder) return null;

  return (
    <section
      className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${paddingClass}`}
      aria-label="Advertisement"
    >
      {client ? (
        <ClsSafeAdSlot slot={slot} />
      ) : (
        <div className="min-h-[90px] w-full rounded-2xl bg-slate-100/80 border border-dashed border-slate-300/90 flex flex-col sm:flex-row items-center justify-center gap-2 px-4 py-3 text-center">
          <span className="px-2 py-0.5 rounded bg-slate-200/90 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500">
            Ad
          </span>
          <span className="text-xs font-medium text-slate-400">
            Advertisement Space &bull; CLS-Safe Responsive Banner
          </span>
        </div>
      )}
    </section>
  );
}
