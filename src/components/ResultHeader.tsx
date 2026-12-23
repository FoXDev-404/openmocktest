'use client';

import { SiteHeader } from '@/components/SiteHeader';
import { ROUTES } from '@/config/routes';
import { t } from '@/lib/i18n';
import type { Lang } from '@/types/domain';

type HeaderProps = {
  lang: Lang;
  onLanguageChange: (lang: Lang) => void;
  signInHref: string;
  userName?: string | null;
  activeNavHref?: string;
  hideSignInCta?: boolean;
};

export function ResultHeader({
  lang,
  onLanguageChange,
  signInHref,
  userName,
  activeNavHref,
  hideSignInCta = false,
}: HeaderProps) {
  return (
    <SiteHeader
      brandHref={ROUTES.home}
      tagline={<span data-i18n="brandTag">{t(lang, 'brandTag')}</span>}
      lang={lang}
      onLanguageChange={onLanguageChange}
      signInHref={signInHref}
      userName={userName}
      activeNavHref={activeNavHref}
      hideAuthCta={hideSignInCta}
    />
  );
}
