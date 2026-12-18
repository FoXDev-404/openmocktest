import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SITE_NAV } from '@/config/exams';
import { ROUTES } from '@/config/routes';
import { BRAND_TAGLINE, catalogCopy, t } from '@/lib/i18n';

export default function NotFound() {
  return (
    <div className="site-page flex min-h-screen flex-col">
      <SiteHeader tagline={BRAND_TAGLINE}>
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
          {SITE_NAV.map(({ href, label }) => (
            <Link key={href} href={href} prefetch={false} className="site-header-nav-link">
              {t('en', label)}
            </Link>
          ))}
        </nav>
        <Link href={ROUTES.rrbNtpcGraduate} className="site-header-cta hidden sm:inline-flex items-center px-4 py-2 text-sm font-bold whitespace-nowrap">
          Live RRB NTPC &rarr;
        </Link>
      </SiteHeader>
      <main className="site-container flex-1 py-16 text-center">
        <span className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-xs font-bold text-slate-600">
          HTTP 404
        </span>
        <h1 className="mt-3 mb-2 font-display text-3xl font-extrabold text-slate-900">
          {catalogCopy.missing}
        </h1>
        <p className="mx-auto mb-6 max-w-md text-sm text-slate-600">
          The page or paper you requested is unavailable. Jump back to live exam hubs or practice tools below.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link className="site-button inline-flex items-center px-5 py-2.5 text-sm font-bold" href={ROUTES.home}>
            {catalogCopy.home} →
          </Link>
          <Link className="site-button-secondary inline-flex items-center px-5 py-2.5 text-sm font-semibold" href={ROUTES.mockTests}>
            {catalogCopy.mock}
          </Link>
          <Link className="site-button-secondary inline-flex items-center px-5 py-2.5 text-sm font-semibold" href={ROUTES.rrbNtpcGraduatePyq}>
            {catalogCopy.pyq}
          </Link>
          <Link className="site-button-secondary inline-flex items-center px-5 py-2.5 text-sm font-semibold" href={ROUTES.dailyQuiz}>
            Daily Quiz
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
