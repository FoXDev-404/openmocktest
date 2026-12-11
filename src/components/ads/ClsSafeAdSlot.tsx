'use client';

import Script from 'next/script';
import { useEffect } from 'react';

declare global {
  interface Window {
    adsbygoogle?: object[];
  }
}

type ClsSafeAdSlotProps = {
  slot: string;
  format?: string;
  label?: string;
  className?: string;
};

/**
 * Reserves height before AdSense loads (CLS-safe) and collapses unfilled units
 * through the global `ins.adsbygoogle[data-ad-status="unfilled"]` rule.
 */
export function ClsSafeAdSlot({
  slot,
  format = 'auto',
  label = 'Advertisement',
  className = '',
}: ClsSafeAdSlotProps) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

  useEffect(() => {
    if (!client) return;
    try {
      const queue = (window.adsbygoogle ??= []);
      queue.push({});
    } catch {
      // AdSense can reject a push before its script has executed.
    }
  }, [client]);

  if (!client) return null;

  return (
    <div className={`my-8 min-h-[100px] ${className}`.trim()}>
      <span className="mb-1 block text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <ins
        className="adsbygoogle block"
        style={{ display: 'block' }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
      <Script
        id="adsbygoogle-js"
        async
        strategy="afterInteractive"
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
        crossOrigin="anonymous"
      />
    </div>
  );
}
