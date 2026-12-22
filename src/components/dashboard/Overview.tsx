'use client';
import { PageSections } from '@/components/PageSections';
import { initialLayout, studentClasses, type Layout } from '@/lib/page-builder';
import Link from 'next/link';
import {
  ArrowRight,
  Bookmark,
  CalendarCheck2,
  CalendarDays,
  ChevronRight,
  Flame,
  ListChecks,
  Target,
} from 'lucide-react';
import { ROUTES } from '@/config/routes';
import { progressTabHref } from '@/lib/dashboard-progress';
import { dashboardCopy } from '@/lib/i18n';
import { profileTabHref } from '@/lib/profile';
import type { DashboardData } from '@/server/dashboard-pages';
import type { Lang } from '@/types/domain';
import { AttemptsTable } from './AttemptsTable';
import { ScoreTrend } from './ScoreTrend';

type OverviewData = Extract<DashboardData, { view: 'dashboard' }>;

export function Overview({ data, lang, layout = initialLayout('dashboard') }: { data: OverviewData; lang: Lang; layout?: Layout }) {
  const c = dashboardCopy[lang];
  const name = data.profile.display_name?.trim() || c.learner;
  const latest = data.attempts[0];
  const dateFormat = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  });
  const latestTitle = latest
    ? lang === 'hi'
      ? latest.mock_tests.title_hi
      : latest.mock_tests.title_en
    : null;
  const subjectName = (subject: OverviewData['subjects'][number]) => {
    if (lang === 'hi') return subject.nameHi ?? subject.nameEn ?? `${c.section} ${subject.code}`;
    return subject.nameEn ?? subject.nameHi ?? `${c.section} ${subject.code}`;
  };
  const focus = data.subjects.slice().sort((a, b) => a.accuracy - b.accuracy)[0];
  const tiles = [
    {
      key: 'attempts',
      icon: CalendarCheck2,
      value: String(data.count),
      label: c.testsAttempted,
      note: (
        <>
          <strong className="font-bold">{data.thisWeek}</strong> {c.thisWeek}
        </>
      ),
    },
    {
      key: 'best',
      icon: Target,
      value: data.bestAccuracy === null ? '—' : `${data.bestAccuracy}%`,
      label: c.bestAccuracy,
      note: c.acrossAllTests,
    },
    {
      key: 'practised',
      icon: ListChecks,
      value: String(data.questionsPractised),
      label: c.questionsPractised,
      note: c.fromAttempts,
    },
    {
      key: 'streak',
      icon: Flame,
      value: String(data.streak),
      label: c.dayStreak,
      note: `${c.best} ${data.bestStreak} ${c.days}`,
    },
  ];
  const quickLinks = [
    { href: ROUTES.dailyQuiz, label: c.dailyQuiz },
    { href: ROUTES.typingTool, label: c.typingTest },
    { href: ROUTES.revision, label: c.revisionNotebook },
    { href: ROUTES.dashboardTests, label: c.myTests },
  ];
  return (
    <div className={studentClasses(layout.studentStyle)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {c.welcomeBack} {name}!
          </h1>
          <p className="mt-1 text-slate-600">
            {data.targetExam
              ? `${c.continuePrefix}${data.targetExam.name}${c.continueSuffix}`
              : c.continueLine}
          </p>
        </div>
        <p className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
          <CalendarDays className="h-4 w-4" aria-hidden />
          <time dateTime={data.today.iso}>{lang === 'hi' ? data.today.labelHi : data.today.labelEn}</time>
        </p>
      </div>

      <PageSections value={layout} lang={lang} sections={{
        target: (
          <section className="site-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-blue-50 via-sky-50 to-white p-5 sm:p-6">
              <div className="min-w-0 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-blue-700">{c.targetExam}</p>
                <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                  {data.targetExam?.name ?? c.noTarget}
                </h2>
                {data.coverage ? (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-slate-700">
                      {c.coverage}: {data.coverage.attempted} {c.of} {data.coverage.published} {c.tests} ·{' '}
                      {data.coverage.percent}%
                    </p>
                    <div
                      role="progressbar"
                      aria-label={c.coverage}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={data.coverage.percent}
                      className="h-2.5 w-64 max-w-full overflow-hidden rounded-full bg-blue-100"
                    >
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${data.coverage.percent}%` }} />
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">{data.targetExam ? c.noCoverage : c.noTarget}</p>
                )}
              </div>
              <Link
                href={profileTabHref('exam-preferences')}
                className="site-button-secondary inline-flex min-h-[44px] items-center px-4 text-sm font-bold"
              >
                {data.targetExam ? c.changeExam : c.chooseExam}
              </Link>
            </div>
          </section>
        ),
        stats: (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {tiles.map((tile) => (
              <div key={tile.key} className="site-card flex items-center gap-3 p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <tile.icon className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-2xl font-extrabold text-slate-900">{tile.value}</p>
                  <p className="text-xs font-bold text-slate-700">{tile.label}</p>
                  <p className="text-[11px] text-slate-600">{tile.note}</p>
                </div>
              </div>
            ))}
          </div>
        ),
        performance: (
          <div className="grid gap-6 lg:grid-cols-2">
            <ScoreTrend attempts={data.attempts} lang={lang} />
            <section className="site-card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-slate-900">{c.subjectAccuracy}</h2>
                <Link
                  href={progressTabHref('subject-wise')}
                  className="inline-flex min-h-[44px] items-center gap-1 text-sm font-bold text-[var(--site-brand)] hover:underline"
                >
                  {c.details}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              {data.subjects.length === 0 ? (
                <p className="py-6 text-slate-600">{c.noSubjects}</p>
              ) : (
                <ul className="space-y-4">
                  {data.subjects.map((subject) => {
                    const label = subjectName(subject);
                    return (
                      <li key={subject.code} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="font-semibold text-slate-800">{label}</span>
                          <span className="font-extrabold text-slate-900">{Math.round(subject.accuracy)}%</span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={label}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(subject.accuracy)}
                          className="h-2 overflow-hidden rounded-full bg-slate-100"
                        >
                          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${subject.accuracy}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        ),
        practice: (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <AttemptsTable attempts={data.attempts.slice(0, 5)} lang={lang} viewAllHref={ROUTES.dashboardTests} />

            <aside className="space-y-4">
              <section className="site-card space-y-3 p-5">
                <h2 className="text-lg font-extrabold text-slate-900">{c.continuePreparation}</h2>
                {latest && latestTitle ? (
                  <>
                    <div>
                      <p className="font-bold text-slate-900">{latestTitle}</p>
                      <p className="text-sm text-slate-600">
                        <time dateTime={latest.submitted_at}>{dateFormat.format(new Date(latest.submitted_at))}</time>
                        {' · '}
                        {latest.score} / {latest.mock_tests.total_marks} · {Math.round(latest.accuracy)}%
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={latest.resultHref}
                        className="site-button inline-flex min-h-[44px] items-center px-4 text-sm font-bold"
                      >
                        {c.viewResult}
                      </Link>
                      {latest.retakeHref && (
                        <Link
                          href={latest.retakeHref}
                          className="site-button-secondary inline-flex min-h-[44px] items-center px-4 text-sm font-bold"
                        >
                          {c.retake}
                        </Link>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-slate-600">{c.empty}</p>
                )}
              </section>

              <section className="site-card space-y-2 p-5">
                <h2 className="text-lg font-extrabold text-slate-900">{c.quickPractice}</h2>
                <ul className="divide-y divide-slate-100">
                  {quickLinks.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="flex min-h-[44px] items-center justify-between gap-3 text-sm font-semibold text-slate-700 hover:text-[var(--site-brand)]"
                      >
                        {item.label}
                        <ChevronRight className="h-4 w-4" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="site-card space-y-1 p-5">
                <h2 className="text-lg font-extrabold text-slate-900">{c.thisWeekTitle}</h2>
                <p className="text-slate-700">
                  <strong className="text-2xl font-extrabold text-slate-900">{data.thisWeek}</strong> {c.attemptsCount}{' '}
                  {c.inLast7Days}
                </p>
              </section>

              <section className="site-card space-y-2 p-5">
                <h2 className="text-lg font-extrabold text-slate-900">{c.focusArea}</h2>
                {focus ? (
                  <>
                    <p className="font-bold text-slate-900">
                      {subjectName(focus)} · {Math.round(focus.accuracy)}%
                    </p>
                    <Link
                      href={ROUTES.bookmarks}
                      className="inline-flex min-h-[44px] items-center gap-1 text-sm font-bold text-[var(--site-brand)] hover:underline"
                    >
                      <Bookmark className="h-4 w-4" aria-hidden />
                      {c.reviseBookmarks}
                    </Link>
                  </>
                ) : (
                  <p className="text-slate-600">{c.noFocus}</p>
                )}
              </section>
            </aside>
          </div>
        ),
      }} />
    </div>
  );
}
