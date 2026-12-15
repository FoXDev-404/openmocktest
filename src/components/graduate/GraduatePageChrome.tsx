'use client';

import { useEffect, type ReactNode } from 'react';
import { ResultFooter } from '@/components/ResultFooter';
import { ResultHeader } from '@/components/ResultHeader';
import { ROUTES, ntpcTrackHubPath } from '@/config/routes';
import type { NtpcTrack } from '@/lib/ntpc-graduate';
import type { Lang } from '@/types/domain';
import './graduate.css';

type Props = {
  lang: Lang;
  onLanguageChange: (lang: Lang) => void;
  track?: NtpcTrack;
  activeNavHref?: string;
  children: ReactNode;
};

export function GraduatePageChrome({
  lang,
  onLanguageChange,
  track = 'graduate',
  activeNavHref,
  children,
}: Props) {
  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [lang]);

  const signInHref = `${ROUTES.login}?next=${encodeURIComponent(ntpcTrackHubPath(track))}`;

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
      <ResultFooter lang={lang} />
    </div>
  );
}
