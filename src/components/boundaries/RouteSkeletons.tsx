'use client';

import Link from 'next/link';
import * as nextNavigation from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import {
  Bookmark,
  FileText,
  Home,
  LayoutDashboard,
  ScrollText,
  Settings,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import { ResultFooter } from '@/components/ResultFooter';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ROUTES } from '@/config/routes';
import { useAuthUser, userInitials } from '@/hooks/useAuthUser';
import { BRAND_TAGLINE, boundaryCopy, catalogCopy, dashboardCopy } from '@/lib/i18n';
import {
  SkeletonBlock,
  SkeletonCard,
  SkeletonChartCard,
  SkeletonCircle,
  SkeletonListCard,
  SkeletonStatCard,
  SkeletonStatusContainer,
  SkeletonTableRows,
  SkeletonText,
} from './SkeletonPrimitives';

const useSafePathname: () => string | null = (() => {
  try {
    return typeof nextNavigation.usePathname === 'function'
      ? nextNavigation.usePathname
      : () => null;
  } catch {
    return () => null;
  }
})();

function normalizePath(path: string | null | undefined): string {
  if (!path) return '';
  if (path === '/') return '/';
  return path.endsWith('/') ? path : `${path}/`;
}

function resolveDashboardActiveHref(pathname: string | null): string {
  const normalized = normalizePath(pathname);
  if (normalized.startsWith(ROUTES.dashboardTests)) return ROUTES.dashboardTests;
  if (normalized.startsWith(ROUTES.bookmarks)) return ROUTES.bookmarks;
  if (normalized.startsWith(ROUTES.dashboardProgress) || normalized.startsWith('/dashboard/reports/')) {
    return ROUTES.dashboardProgress;
  }
  if (normalized.startsWith(ROUTES.dashboardProfile)) return ROUTES.dashboardProfile;
  if (normalized.startsWith(ROUTES.settings)) return ROUTES.settings;
  return ROUTES.dashboard;
}

export function DashboardSidebarShell({ activeHref }: { activeHref?: string }) {
  const pathname = useSafePathname();
  const auth = useAuthUser();
  const c = dashboardCopy.en;
  const resolvedActiveHref = activeHref ?? resolveDashboardActiveHref(pathname);
  const displayName = auth.userName?.trim() || null;

  const railItems: { href: string; label: string; icon: LucideIcon }[] = [
    { href: ROUTES.home, label: c.home, icon: Home },
    { href: ROUTES.dashboard, label: c.dashboard, icon: LayoutDashboard },
    { href: ROUTES.dashboardTests, label: c.myTests, icon: FileText },
    { href: ROUTES.bookmarks, label: c.bookmarks, icon: Bookmark },
    { href: ROUTES.rrbNtpcGraduatePyq, label: c.pyqs, icon: ScrollText },
    { href: ROUTES.dashboardProgress, label: c.reports, icon: TrendingUp },
    { href: ROUTES.dashboardProfile, label: c.profile, icon: UserRound },
    { href: ROUTES.settings, label: c.settings, icon: Settings },
  ];

  const mobileItems = [
    { href: ROUTES.dashboard, label: c.dashboard },
    { href: ROUTES.dashboardTests, label: c.myTests },
    { href: ROUTES.bookmarks, label: c.bookmarks },
    { href: ROUTES.dashboardProgress, label: c.reports },
    { href: ROUTES.dashboardProfile, label: c.profile },
    { href: ROUTES.settings, label: c.settings },
  ];

  return (
    <>
      <nav
        aria-label={c.personalWorkspace}
        className="no-print mb-4 flex items-start gap-2 lg:hidden"
      >
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
          {mobileItems.map((item) => {
            const active = item.href === resolvedActiveHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={
                  active
                    ? 'inline-flex min-h-[44px] shrink-0 items-center rounded-xl bg-[var(--site-brand)] px-3 text-sm font-bold text-white'
                    : 'inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700'
                }
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <aside className="no-print hidden lg:block">
        <div className="site-card space-y-5 p-4 lg:sticky lg:top-6">
          <div className="flex items-center gap-3">
            {displayName ? (
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-extrabold text-blue-700">
                {userInitials(displayName)}
              </span>
            ) : (
              <SkeletonCircle className="h-11 w-11" />
            )}
            <div className="min-w-0 flex-1">
              {displayName ? (
                <p className="truncate font-bold text-slate-900">{displayName}</p>
              ) : (
                <SkeletonText className="mb-1.5 h-3.5 w-28" />
              )}
              <p className="truncate text-xs text-slate-600">{c.personalWorkspace}</p>
            </div>
          </div>

          <nav aria-label={c.personalWorkspace} className="space-y-1">
            {railItems.map((item) => {
              const active = item.href === resolvedActiveHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'flex min-h-[44px] items-center gap-3 rounded-xl bg-[var(--site-brand)] px-3 text-sm font-bold text-white shadow-sm'
                      : 'flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100'
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
}

export function DashboardSkeleton() {
  return (
    <SkeletonStatusContainer
      label={boundaryCopy.en.loadingDashboard}
      className="site-page flex min-h-screen flex-col"
    >
      <SiteHeader tagline={BRAND_TAGLINE} signInHref={ROUTES.login} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-6 xl:gap-8">
          <DashboardSidebarShell />
          <section
            aria-label={boundaryCopy.en.loadingDashboard}
            className="min-w-0 w-full space-y-6"
          >
            {/* 1. Target-exam header skeleton card */}
            <SkeletonCard className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-3">
                <SkeletonText className="h-3.5 w-28" />
                <SkeletonBlock className="h-7 w-64 sm:w-80" />
              </div>
              <SkeletonBlock className="h-10 w-36 shrink-0 rounded-full" />
            </SkeletonCard>

            {/* 2. Three equal study stat cards */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <SkeletonStatCard labelWidth="w-24" valueWidth="w-32" />
              <SkeletonStatCard labelWidth="w-28" valueWidth="w-28" />
              <SkeletonStatCard labelWidth="w-20" valueWidth="w-36" />
            </div>

            {/* 3. Lower two-column section: score trend chart + recent attempts */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <SkeletonChartCard className="lg:col-span-7" />
              <SkeletonListCard rows={4} className="lg:col-span-5" />
            </div>
          </section>
        </div>
      </main>
      <ResultFooter lang="en" />
    </SkeletonStatusContainer>
  );
}

export function ExamHubSkeleton({ ntpc = false }: { ntpc?: boolean }) {
  return (
    <SkeletonStatusContainer label={boundaryCopy.en.loadingExamHub}>
      <SiteHeader
        tagline={BRAND_TAGLINE}
        below={
          ntpc ? (
            <div
              aria-hidden="true"
              className="hidden border-t border-white/10 bg-[#081529]/95 lg:block"
            >
              <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
                {[0, 1, 2, 3, 4, 5].map((item) => (
                  <div key={item} className="h-4 w-20 rounded-full bg-white/10" />
                ))}
              </div>
            </div>
          ) : undefined
        }
      />

      {/* Hero banner placeholder */}
      <section className="hero-bg border-b border-white/10 py-10 sm:py-14">
        <div className="site-container space-y-4">
          <div aria-hidden="true" className="h-5 w-36 rounded-full bg-white/15" />
          <div aria-hidden="true" className="h-9 w-3/4 max-w-xl rounded-xl bg-white/15" />
          <div aria-hidden="true" className="h-4 w-full max-w-2xl rounded-full bg-white/10" />
          <div className="flex flex-wrap gap-3 pt-2">
            <div aria-hidden="true" className="h-11 w-44 rounded-xl bg-blue-500/40" />
            <div aria-hidden="true" className="h-11 w-36 rounded-xl bg-white/10" />
          </div>
        </div>
      </section>

      <main className="site-container flex-1 space-y-6 py-8">
        {/* Filter chips */}
        <div className="flex flex-wrap items-center gap-2">
          {[0, 1, 2, 3].map((chip) => (
            <SkeletonBlock key={chip} className="h-9 w-28 rounded-full" />
          ))}
        </div>

        {/* Paper card grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((card) => (
            <SkeletonCard key={card} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <SkeletonText className="h-4 w-24" />
                <SkeletonText className="h-5 w-16" />
              </div>
              <SkeletonBlock className="h-6 w-5/6" />
              <div className="flex gap-3">
                <SkeletonText className="h-3.5 w-20" />
                <SkeletonText className="h-3.5 w-20" />
              </div>
              <SkeletonBlock className="h-10 w-full rounded-xl" />
            </SkeletonCard>
          ))}
        </div>
      </main>
      <SiteFooter />
    </SkeletonStatusContainer>
  );
}

export function ToolWorkspaceSkeleton({
  variant = 'quiz',
}: {
  variant?: 'quiz' | 'typing' | 'login';
}) {
  const label =
    variant === 'login' ? boundaryCopy.en.loadingLogin : boundaryCopy.en.loadingTool;

  return (
    <SkeletonStatusContainer label={label}>
      <SiteHeader tagline={BRAND_TAGLINE} hideAuthCta={variant === 'login'} />
      {variant === 'quiz' && (
        <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-12 sm:px-6">
          <SkeletonCard className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <SkeletonText className="h-4 w-32" />
              <SkeletonBlock className="h-7 w-24 rounded-full" />
            </div>
            <SkeletonBlock className="h-7 w-5/6" />
            <div className="space-y-3 pt-2">
              {[0, 1, 2, 3].map((opt) => (
                <SkeletonBlock key={opt} className="h-12 w-full rounded-xl" />
              ))}
            </div>
            <div className="flex justify-end pt-2">
              <SkeletonBlock className="h-11 w-36 rounded-xl" />
            </div>
          </SkeletonCard>
          <SkeletonCard className="space-y-3">
            <SkeletonBlock className="h-5 w-48" />
            <SkeletonText className="h-3.5 w-full" />
            <SkeletonText className="h-3.5 w-4/5" />
          </SkeletonCard>
        </main>
      )}

      {variant === 'typing' && (
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-10 sm:px-6 lg:px-8">
          <SkeletonCard className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-2">
                <SkeletonText className="h-3.5 w-28" />
                <SkeletonBlock className="h-7 w-64" />
              </div>
              <div className="flex gap-2">
                <SkeletonBlock className="h-10 w-24 rounded-xl" />
                <SkeletonBlock className="h-10 w-24 rounded-xl" />
                <SkeletonBlock className="h-10 w-24 rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[0, 1, 2, 3].map((stat) => (
                <SkeletonBlock key={stat} className="h-20 w-full rounded-2xl" />
              ))}
            </div>
            <SkeletonBlock className="h-40 w-full rounded-2xl" />
            <SkeletonBlock className="h-24 w-full rounded-2xl" />
          </SkeletonCard>
        </main>
      )}

      {variant === 'login' && (
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SkeletonCard className="space-y-5">
              <SkeletonText className="h-4 w-32" />
              <SkeletonBlock className="h-8 w-3/4" />
              <SkeletonText className="h-3.5 w-full" />
              <SkeletonText className="h-3.5 w-5/6" />
              <div className="space-y-3 pt-2">
                {[0, 1, 2, 3].map((item) => (
                  <SkeletonBlock key={item} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            </SkeletonCard>
            <SkeletonCard className="space-y-5">
              <SkeletonBlock className="h-7 w-48" />
              <SkeletonText className="h-3.5 w-5/6" />
              <SkeletonBlock className="h-12 w-full rounded-xl" />
              <SkeletonBlock className="h-11 w-full rounded-xl" />
            </SkeletonCard>
          </div>
        </main>
      )}
      <SiteFooter />
    </SkeletonStatusContainer>
  );
}

export function AdminWorkspaceSkeleton() {
  return (
    <SkeletonStatusContainer
      label={boundaryCopy.en.loadingAdmin}
      className="site-page flex min-h-screen flex-col"
    >
      <SiteHeader tagline={BRAND_TAGLINE} signInHref={ROUTES.login} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-6 xl:gap-8">
          <aside className="site-card mb-5 space-y-4 p-4 lg:sticky lg:top-24">
            <div className="flex items-center gap-3">
              <SkeletonCircle className="h-9 w-9" />
              <div className="flex-1 space-y-2">
                <SkeletonText className="h-3 w-16" />
                <SkeletonText className="h-4 w-28" />
              </div>
            </div>
            <div className="space-y-2">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <SkeletonBlock key={item} className="h-10 w-full rounded-xl" />
              ))}
            </div>
          </aside>
          <div className="min-w-0 space-y-6">
            <SkeletonBlock className="h-8 w-52" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SkeletonStatCard labelWidth="w-24" valueWidth="w-20" />
              <SkeletonStatCard labelWidth="w-28" valueWidth="w-24" />
              <SkeletonStatCard labelWidth="w-24" valueWidth="w-20" />
            </div>
            <SkeletonTableRows rows={5} columns={4} />
          </div>
        </div>
      </main>
      <ResultFooter lang="en" />
    </SkeletonStatusContainer>
  );
}

export function ResultSkeleton() {
  return (
    <SkeletonStatusContainer
      label={catalogCopy.loading}
      className="min-h-screen bg-site-canvas"
    >
      <div className="site-header h-16 w-full" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <SkeletonCard className="space-y-4 p-6 sm:p-8">
          <SkeletonBlock className="h-5 w-40 rounded-md" />
          <SkeletonBlock className="h-8 w-3/4 max-w-md" />
          <div className="grid grid-cols-2 gap-4 pt-2 sm:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <SkeletonBlock key={item} className="h-20 rounded-2xl" />
            ))}
          </div>
        </SkeletonCard>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonChartCard />
          <SkeletonListCard rows={4} />
        </div>
      </main>
    </SkeletonStatusContainer>
  );
}

export function HomeSkeleton() {
  return (
    <SkeletonStatusContainer label={boundaryCopy.en.loadingPage}>
      <SiteHeader tagline={BRAND_TAGLINE} />
      <section className="hero-surface border-b border-white/10 py-14 sm:py-20">
        <div className="site-container grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div aria-hidden="true" className="h-6 w-44 rounded-full bg-white/15" />
            <div aria-hidden="true" className="h-12 w-full max-w-xl rounded-xl bg-white/15" />
            <div aria-hidden="true" className="h-4 w-5/6 max-w-lg rounded-full bg-white/10" />
            <div className="flex flex-wrap gap-3 pt-2">
              <div aria-hidden="true" className="h-12 w-48 rounded-xl bg-blue-500/40" />
              <div aria-hidden="true" className="h-12 w-40 rounded-xl bg-white/10" />
            </div>
          </div>
          <div
            aria-hidden="true"
            className="glass-card-dark h-64 rounded-2xl p-6 lg:col-span-5"
          />
        </div>
      </section>
      <main className="site-container flex-1 space-y-6 py-10">
        <SkeletonBlock className="h-7 w-56" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((card) => (
            <SkeletonCard key={card} className="space-y-4">
              <SkeletonText className="h-4 w-28" />
              <SkeletonBlock className="h-6 w-3/4" />
              <SkeletonText className="h-3.5 w-full" />
              <SkeletonBlock className="h-10 w-36 rounded-xl" />
            </SkeletonCard>
          ))}
        </div>
      </main>
      <SiteFooter />
    </SkeletonStatusContainer>
  );
}
