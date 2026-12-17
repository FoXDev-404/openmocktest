'use client';
import Link from 'next/link';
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
import { ROUTES } from '@/config/routes';
import { dashboardCopy } from '@/lib/i18n';
import type { DashboardData } from '@/server/dashboard-pages';
import type { Lang } from '@/types/domain';
import { SignOutButton } from './SignOutButton';

type Props = {
  lang: Lang;
  userName: string;
  view: DashboardData['view'];
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? '';
  if (!first) return 'U';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase() || 'U';
}

const ACTIVE_HREF: Record<DashboardData['view'], string> = {
  dashboard: ROUTES.dashboard,
  tests: ROUTES.dashboardTests,
  progress: ROUTES.dashboardProgress,
  bookmarks: ROUTES.bookmarks,
  profile: ROUTES.dashboardProfile,
  settings: ROUTES.settings,
  report: ROUTES.dashboardProgress,
};

export function DashboardSidebar({ lang, userName, view }: Props) {
  const c = dashboardCopy[lang];
  const activeHref = ACTIVE_HREF[view];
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
          {mobileItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.href === activeHref ? 'page' : undefined}
              className={
                item.href === activeHref
                  ? 'inline-flex min-h-[44px] shrink-0 items-center rounded-xl bg-[var(--site-brand)] px-3 text-sm font-bold text-white'
                  : 'inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700'
              }
            >
              {item.label}
            </Link>
          ))}
        </div>
        <SignOutButton lang={lang} compact />
      </nav>
      <aside className="no-print hidden lg:block">
        <div className="site-card space-y-5 p-4 lg:sticky lg:top-6">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-extrabold text-blue-700">
              {initialsOf(userName)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900">{userName}</p>
              <p className="truncate text-xs text-slate-600">{c.personalWorkspace}</p>
            </div>
          </div>
          <nav aria-label={c.personalWorkspace} className="space-y-1">
            {railItems.map((item) => {
              const active = item.href === activeHref;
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
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                  {item.label}
                </Link>
              );
            })}
            <SignOutButton lang={lang} />
          </nav>
        </div>
      </aside>
    </>
  );
}
