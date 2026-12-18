'use client';

import { useEffect, type ReactNode } from 'react';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import { ROUTES, ntpcTrackHubPath } from '@/config/routes';
import type { NtpcTrack } from '@/lib/ntpc-graduate';
import type { ExamCategory, Lang } from '@/types/domain';
import './graduate.css';

type Props = {
  lang: Lang;
  onLanguageChange: (lang: Lang) => void;
  track?: NtpcTrack;
  /** Public hub path used for the sign-in `next` parameter. Defaults to the NTPC track hub. */
  hubHref?: string;
  activeNavHref?: string;
  footerExamCategory?: ExamCategory;
  children: ReactNode;
};

export function GraduatePageChrome({
  lang,
  onLanguageChange,
  track = 'graduate',
  hubHref,
  activeNavHref,
  footerExamCategory,
  children,
}: Props) {
  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [lang]);

  const signInHref = `${ROUTES.login}?next=${encodeURIComponent(hubHref ?? ntpcTrackHubPath(track))}`;

  return (
    <div className="grad-page" lang={lang}>
      <ResultHeader
        lang={lang}
        onLanguageChange={onLanguageChange}
        signInHref={signInHref}
        activeNavHref={activeNavHref}
        hideSignInCta
      />
      <main className="grad-main">{children}</main>
      <ResultFooter lang={lang} examCategory={footerExamCategory} />
    </div>
  );
}
