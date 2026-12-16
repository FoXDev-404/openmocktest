'use client';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  Bookmark,
  BookOpenCheck,
  CalendarDays,
  ClipboardList,
  FileText,
  GraduationCap,
  Home,
  Keyboard,
  LayoutDashboard,
  ScrollText,
  Settings,
  TrendingUp,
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
  weakChapters: ROUTES.weakChapters,
  bookmarks: ROUTES.bookmarks,
  settings: ROUTES.settings,
};

export function DashboardSidebar({ lang, userName, view }: Props) {
  const c = dashboardCopy[lang];
  const activeHref = ACTIVE_HREF[view];
  const groups: { key: 'preparation' | 'account' | 'explore'; items: { href: string; label: string; icon: LucideIcon }[] }[] = [
    {
      key: 'preparation',
      items: [
        { href: ROUTES.dashboard, label: c.dashboard, icon: LayoutDashboard },
        { href: ROUTES.dashboardTests, label: c.myTests, icon: FileText },
        { href: ROUTES.bookmarks, label: c.bookmarks, icon: Bookmark },
        { href: ROUTES.weakChapters, label: c.progress, icon: TrendingUp },
      ],
    },
    {
      key: 'account',
      items: [
        { href: ROUTES.mockTests, label: c.myExams, icon: GraduationCap },
        { href: ROUTES.settings, label: c.settings, icon: Settings },
      ],
    },
    {
      key: 'explore',
      items: [
        { href: ROUTES.mockTests, label: c.mockTests, icon: ClipboardList },
        { href: ROUTES.rrbNtpcGraduatePyq, label: c.pyqs, icon: ScrollText },
        { href: ROUTES.dailyQuiz, label: c.dailyQuiz, icon: CalendarDays },
        { href: ROUTES.typingTool, label: c.typingTest, icon: Keyboard },
        { href: ROUTES.revision, label: c.revisionNotebook, icon: BookOpenCheck },
      ],
    },
  ];
  const mobileItems = [
    { href: ROUTES.dashboard, label: c.dashboard },
    { href: ROUTES.dashboardTests, label: c.myTests },
    { href: ROUTES.bookmarks, label: c.bookmarks },
    { href: ROUTES.weakChapters, label: c.progress },
    { href: ROUTES.settings, label: c.settings },
  ];
  return (
    <>
      <nav aria-label={c.personalWorkspace} className="mb-4 flex items-start gap-2 lg:hidden">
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
      <aside className="hidden lg:block">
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
            <Link
              href={ROUTES.home}
              className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Home className="h-4 w-4 shrink-0" aria-hidden />
              {c.home}
            </Link>
            {groups.map((group) => (
              <div key={group.key} className="space-y-1 pt-2">
                <p className="px-3 pt-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  {c[group.key]}
                </p>
                {group.items.map((item) => {
                  const active = item.href === activeHref;
                  return (
                    <Link
                      key={`${group.key}:${item.href}`}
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
                {group.key === 'account' && <SignOutButton lang={lang} />}
              </div>
            ))}
          </nav>
        </div>
      </aside>
    </>
  );
}
