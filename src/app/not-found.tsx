import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { ROUTES } from '@/config/routes';
import { catalogCopy } from '@/lib/i18n';
export default function NotFound() {
  return (
    <div className="site-page flex min-h-screen flex-col">
      <SiteHeader tagline="100% Free • Zero OTP">
        <Link href={ROUTES.mockTests} className="site-header-cta px-4 py-2 text-sm font-bold">
          {catalogCopy.mock}
        </Link>
      </SiteHeader>
      <main className="site-container flex-1 py-14 text-center">
        <h1 className="mb-4 text-2xl font-bold">{catalogCopy.missing}</h1>
        <a className="font-bold site-link" href={ROUTES.home}>
          {catalogCopy.home}
        </a>
      </main>
      <SiteFooter />
    </div>
  );
}
