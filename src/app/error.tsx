'use client';
import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { ROUTES } from '@/config/routes';
import { catalogCopy, hubCopy } from '@/lib/i18n';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="site-page flex min-h-screen flex-col">
      <SiteHeader tagline="100% Free • Zero OTP">
        <Link href={ROUTES.mockTests} className="site-header-cta px-4 py-2 text-sm font-bold">
          {catalogCopy.mock}
        </Link>
      </SiteHeader>
      <main className="site-container flex-1 py-14 text-center">
        <h1 className="mb-4 text-2xl font-bold">{catalogCopy.failure}</h1>
        <button className="site-button px-4 py-2" onClick={reset}>
          {hubCopy.retry}
        </button>
      </main>
      <SiteFooter />
    </div>
  );
}
