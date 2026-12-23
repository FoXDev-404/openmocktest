'use client';

import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { ROUTES } from '@/config/routes';
import { BRAND_TAGLINE, catalogCopy, hubCopy } from '@/lib/i18n';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="site-page flex min-h-screen flex-col">
      <SiteHeader
        tagline={BRAND_TAGLINE}
        action={
          <Link
            href={ROUTES.mockTests}
            className="site-header-cta hidden xl:inline-flex items-center rounded-xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap"
          >
            {catalogCopy.mock}
          </Link>
        }
      />
      <main className="site-container flex-1 py-16 text-center">
        <h1 className="mb-3 font-display text-2xl font-extrabold text-slate-900">
          {catalogCopy.failure}
        </h1>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="site-button px-5 py-2.5 text-sm font-bold" onClick={reset}>
            {hubCopy.retry}
          </button>
          <Link className="site-button-secondary inline-flex items-center px-5 py-2.5 text-sm font-semibold" href={ROUTES.home}>
            {catalogCopy.home}
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
