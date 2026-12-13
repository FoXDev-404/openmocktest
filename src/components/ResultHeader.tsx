'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SiteHeader } from '@/components/SiteHeader';
import { SITE_NAV } from '@/config/exams';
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

function userInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? '';
  if (!first) return 'U';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? '';
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase() || 'U';
}

export function ResultHeader({
  lang,
  onLanguageChange,
  signInHref,
  userName,
  activeNavHref,
  hideSignInCta = false,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <SiteHeader
      brandHref={ROUTES.home}
      tagline={<span data-i18n="brandTag">{t(lang, 'brandTag')}</span>}
      below={
        <div
          id="mobile-menu"
          className={`${menuOpen ? '' : 'hidden '}site-container site-header-panel lg:hidden pb-4 pt-2 border-t space-y-1`}
        >
          {SITE_NAV.map(({ href, label }) => {
            const isActive = activeNavHref === href;
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                onClick={() => setMenuOpen(false)}
                data-i18n={label}
                className={`site-header-nav-link is-block${isActive ? ' is-active' : ''}`}
              >
                {t(lang, label)}
              </Link>
            );
          })}
          {userName ? (
            <Link
              href={ROUTES.dashboard}
              prefetch={false}
              onClick={() => setMenuOpen(false)}
              className="site-header-nav-link is-block font-bold"
            >
              {userName}
            </Link>
          ) : hideSignInCta ? null : (
            <Link
              href={signInHref}
              onClick={() => setMenuOpen(false)}
              data-i18n="navSignIn"
              className="site-header-cta mt-1 flex w-full items-center justify-center px-3 py-2 text-sm font-bold"
            >
              {t(lang, 'navSignIn')}
            </Link>
          )}
        </div>
      }
    >
      <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
        {SITE_NAV.map(({ href, label }) => {
          const isActive = activeNavHref === href;
          return (
            <Link
              key={href}
              href={href}
              prefetch={false}
              data-i18n={label}
              className={`site-header-nav-link${isActive ? ' is-active' : ''}`}
            >
              {t(lang, label)}
            </Link>
          );
        })}
      </nav>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <div className="site-header-lang-group" role="group" aria-label="Language Switcher">
          {(['en', 'hi'] as const).map((language) => (
            <button
              key={language}
              id={`lang-btn-${language}`}
              type="button"
              aria-pressed={lang === language}
              onClick={() => onLanguageChange(language)}
              className={`site-header-lang-btn${lang === language ? ' is-active' : ''}`}
            >
              {language === 'en' ? 'EN' : 'हिंदी'}
            </button>
          ))}
        </div>
        {userName ? (
          <Link
            href={ROUTES.dashboard}
            prefetch={false}
            className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold border border-white/15 transition-colors"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--site-brand)] text-[10px] font-extrabold text-white">
              {userInitials(userName)}
            </span>
            <span className="max-w-[120px] truncate">{userName}</span>
          </Link>
        ) : hideSignInCta ? null : (
          <Link
            href={signInHref}
            data-i18n="navSignIn"
            className="site-header-cta hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors"
          >
            {t(lang, 'navSignIn')}
          </Link>
        )}
        <button
          type="button"
          id="mobile-menu-btn"
          onClick={() => setMenuOpen(!menuOpen)}
          className="site-header-icon-btn lg:hidden"
          aria-label="Toggle Menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
            />
          </svg>
        </button>
      </div>
    </SiteHeader>
  );
}
