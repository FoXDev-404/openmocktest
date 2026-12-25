'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Home, RefreshCw } from 'lucide-react';
import { ResultFooter } from '@/components/ResultFooter';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { ROUTES } from '@/config/routes';
import { BRAND_TAGLINE, boundaryCopy } from '@/lib/i18n';
import type { Lang } from '@/types/domain';
import { DashboardSidebarShell } from './RouteSkeletons';

export type ErrorShell = 'dashboard' | 'hub' | 'tool' | 'result' | 'admin' | 'site';
export type ErrorSection =
  | 'default'
  | 'dashboard'
  | 'hub'
  | 'dailyQuiz'
  | 'typingTool'
  | 'result'
  | 'admin';

export type ScopedErrorBoundaryProps = {
  reset: () => void;
  shell: ErrorShell;
  section?: ErrorSection;
  backHref?: string;
  backLabelEn?: string;
  backLabelHi?: string;
  toolWidth?: 'narrow' | 'wide';
  initialLang?: Lang;
};

function copyForSection(lang: Lang, section: ErrorSection) {
  const c = boundaryCopy[lang];
  switch (section) {
    case 'dashboard':
      return { title: c.dashboardTitle, body: c.dashboardBody };
    case 'hub':
      return { title: c.hubTitle, body: c.hubBody };
    case 'dailyQuiz':
      return { title: c.dailyQuizTitle, body: c.dailyQuizBody };
    case 'typingTool':
      return { title: c.typingToolTitle, body: c.typingToolBody };
    case 'result':
      return { title: c.resultTitle, body: c.resultBody };
    case 'admin':
      return { title: c.adminTitle, body: c.adminBody };
    default:
      return { title: c.defaultTitle, body: c.defaultBody };
  }
}

export function ScopedErrorBoundary({
  reset,
  shell,
  section = 'default',
  backHref = ROUTES.home,
  backLabelEn,
  backLabelHi,
  toolWidth = 'wide',
  initialLang = 'en',
}: ScopedErrorBoundaryProps) {
  const [lang, setLang] = useState<Lang>(initialLang);

  useEffect(() => {
    const docLang = document.documentElement.lang;
    if (docLang === 'hi') setLang('hi');
  }, []);

  const c = boundaryCopy[lang];
  const { title, body } = copyForSection(lang, section);
  const safeBackLabel =
    lang === 'hi' ? (backLabelHi ?? c.goHome) : (backLabelEn ?? c.goHome);
  const showHomeSecondary = backHref !== ROUTES.home;

  const alertCard = (
    <section
      role="alert"
      aria-live="assertive"
      className="site-card mx-auto w-full max-w-2xl p-6 sm:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span
          aria-hidden="true"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-site-danger-border bg-site-danger-surface text-site-danger-text"
        >
          <AlertTriangle className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-site-danger-text">
            {c.errorEyebrow}
          </p>
          <h1 className="font-display text-xl font-extrabold text-site-ink sm:text-2xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-site-muted">{body}</p>
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <button
              type="button"
              onClick={reset}
              className="site-button inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold"
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{c.retry}</span>
            </button>
            <Link
              href={backHref}
              className="site-button-secondary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
            >
              {backHref === ROUTES.home ? (
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{safeBackLabel}</span>
            </Link>
            {showHomeSecondary && (
              <Link
                href={ROUTES.home}
                className="site-link inline-flex min-h-[44px] items-center px-2 text-sm font-semibold"
              >
                {c.goHome}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );

  if (shell === 'dashboard') {
    return (
      <div lang={lang} className="site-page flex min-h-screen flex-col">
        <SiteHeader
          tagline={BRAND_TAGLINE}
          lang={lang}
          onLanguageChange={setLang}
          signInHref={ROUTES.login}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-6 xl:gap-8">
            <DashboardSidebarShell />
            <div className="min-w-0 py-2">{alertCard}</div>
          </div>
        </main>
        <ResultFooter lang={lang} />
      </div>
    );
  }

  if (shell === 'admin') {
    return (
      <div lang={lang} className="site-page flex min-h-screen flex-col">
        <SiteHeader
          tagline={BRAND_TAGLINE}
          lang={lang}
          onLanguageChange={setLang}
          signInHref={ROUTES.login}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
          {alertCard}
        </main>
        <ResultFooter lang={lang} />
      </div>
    );
  }

  if (shell === 'result') {
    return (
      <div lang={lang} className="site-page flex min-h-screen flex-col">
        <SiteHeader
          tagline={BRAND_TAGLINE}
          lang={lang}
          onLanguageChange={setLang}
          signInHref={ROUTES.login}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
          {alertCard}
        </main>
        <ResultFooter lang={lang} />
      </div>
    );
  }

  if (shell === 'tool') {
    const containerClass =
      toolWidth === 'narrow'
        ? 'mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6'
        : 'mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8';
    return (
      <div lang={lang} className="site-page flex min-h-screen flex-col">
        <SiteHeader tagline={BRAND_TAGLINE} lang={lang} onLanguageChange={setLang} />
        <main className={containerClass}>{alertCard}</main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div lang={lang} className="site-page flex min-h-screen flex-col">
      <SiteHeader tagline={BRAND_TAGLINE} lang={lang} onLanguageChange={setLang} />
      <main className="site-container flex-1 py-12 sm:py-16">{alertCard}</main>
      <SiteFooter />
    </div>
  );
}
