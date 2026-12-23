'use client';
import type { Layout } from '@/lib/page-builder';
import { useEffect, useState } from 'react';
import { ResultHeader } from '@/components/ResultHeader';
import { ResultFooter } from '@/components/ResultFooter';
import { ROUTES } from '@/config/routes';
import { dashboardCopy } from '@/lib/i18n';
import type { DashboardData } from '@/server/dashboard-pages';
import type { Lang } from '@/types/domain';
import { AttemptsTable } from './AttemptsTable';
import { BookmarksView } from './BookmarksView';
import { DashboardSidebar } from './DashboardSidebar';
import { Overview } from './Overview';
import { ProfileSettings } from './ProfileSettings';
import { Progress } from './Progress';
import { ReportView } from './ReportView';

export function Dashboard({ data, layout }: { data: DashboardData; layout?: Layout }) {
  const [override, setLang] = useState<Lang>();
  const lang = override ?? data.profile.preferred_lang ?? 'en';
  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [lang]);
  const c = dashboardCopy[lang];
  const userName = data.profile.display_name?.trim() || c.personalWorkspace;
  return (
    <div lang={lang} className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <ResultHeader
        lang={lang}
        onLanguageChange={setLang}
        signInHref={ROUTES.login}
        userName={data.profile.display_name || c.dashboard}
      />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-6 xl:gap-8 print:block">
          <DashboardSidebar lang={lang} userName={userName} view={data.view} />
          <div className="min-w-0 space-y-6">
            {data.view === 'dashboard' && <Overview layout={layout} data={data} lang={lang} />}
            {data.view === 'tests' && (
              <>
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900">{c.myTests}</h1>
                  <p className="mt-1 text-slate-600">{c.myTestsIntro}</p>
                </div>
                <AttemptsTable
                  attempts={data.attempts}
                  lang={lang}
                  title={null}
                  pagination={data.pagination}
                />
              </>
            )}
            {data.view === 'bookmarks' && <BookmarksView bookmarks={data.bookmarks} lang={lang} />}
            {data.view === 'progress' && <Progress data={data} lang={lang} />}
            {data.view === 'report' && <ReportView layout={layout} data={data} lang={lang} />}
            {(data.view === 'profile' || data.view === 'settings') && (
              <ProfileSettings
                layout={layout}
                profile={data.profile}
                tab={data.tab}
                attemptCount={data.attemptCount}
                email={data.email}
                base={data.view === 'profile' ? ROUTES.dashboardProfile : ROUTES.settings}
                defaultTab={data.view === 'profile' ? 'profile' : 'exam-preferences'}
                lang={lang}
                onLangChange={setLang}
              />
            )}
          </div>
        </div>
      </main>
      <ResultFooter lang={lang} />
    </div>
  );
}
