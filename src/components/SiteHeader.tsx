'use client';

import Link from 'next/link';
import * as nextNavigation from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { BrandLockup } from '@/components/BrandLockup';
import { CommandPalette, type PaletteItem } from '@/components/CommandPalette';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { SITE_NAV } from '@/config/exams';
import { ROUTES } from '@/config/routes';
import { useAuthUser, userInitials } from '@/hooks/useAuthUser';
import { accessibilityCopy, BRAND_TAGLINE, t } from '@/lib/i18n';
import type { Lang } from '@/types/domain';

export type SiteHeaderProps = {
  brandHref?: string;
  tagline?: ReactNode;
  lang?: Lang;
  onLanguageChange?: (lang: Lang) => void;
  activeNavHref?: string;
  signInHref?: string;
  userName?: string | null;
  hideAuthCta?: boolean;
  action?: ReactNode;
  mobileAction?: ReactNode;
  paletteItems?: readonly PaletteItem[];
  below?: ReactNode;
  mobileSubNav?: ReactNode;
  onOpenPalette?: () => void;
  children?: ReactNode;
};

function normalizePath(path: string | null | undefined): string {
  if (!path) return '';
  if (path === '/') return '/';
  return path.endsWith('/') ? path : `${path}/`;
}

function detectActiveNavHref(normalizedPathname: string): string | undefined {
  if (!normalizedPathname) return undefined;
  if (normalizedPathname === ROUTES.home) return ROUTES.home;
  if (normalizedPathname.startsWith(ROUTES.mockTests)) return ROUTES.mockTests;
  if (normalizedPathname.startsWith(ROUTES.dailyQuiz)) return ROUTES.dailyQuiz;
  if (normalizedPathname.startsWith(ROUTES.typingTool)) return ROUTES.typingTool;
  if (normalizedPathname.includes('/pyq/')) return ROUTES.rrbNtpcGraduatePyq;
  return undefined;
}

const useSafePathname: () => string | null = (() => {
  try {
    return typeof nextNavigation.usePathname === 'function'
      ? nextNavigation.usePathname
      : () => null;
  } catch {
    return () => null;
  }
})();

export function SiteHeader({
  brandHref = ROUTES.home,
  tagline = BRAND_TAGLINE,
  lang = 'en',
  onLanguageChange,
  activeNavHref,
  signInHref,
  userName,
  hideAuthCta = false,
  action,
  mobileAction,
  paletteItems,
  below,
  mobileSubNav,
  onOpenPalette,
  children,
}: SiteHeaderProps) {
  const pathname = useSafePathname();
  const auth = useAuthUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const normalizedPathname = normalizePath(pathname);
  const isLoginRoute = normalizedPathname === ROUTES.login;
  const resolvedActiveNavHref = activeNavHref ?? detectActiveNavHref(normalizedPathname);
  const resolvedUserName = userName ?? auth.userName;
  const showSignIn = !resolvedUserName && !hideAuthCta && !isLoginRoute;

  const resolvedSignInHref =
    signInHref && signInHref.trim()
      ? signInHref
      : normalizedPathname && !isLoginRoute
        ? `${ROUTES.login}?next=${encodeURIComponent(normalizedPathname)}`
        : ROUTES.login;

  const openPalette = useCallback(() => {
    setMenuOpen(false);
    setPaletteOpen(true);
    onOpenPalette?.();
  }, [onOpenPalette]);

  const closePalette = useCallback(() => {
    setPaletteOpen(false);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setMenuOpen(false);
        setPaletteOpen((open) => {
          const next = !open;
          if (next) onOpenPalette?.();
          return next;
        });
      } else if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenPalette]);

  const searchAccessibleName = `${accessibilityCopy[lang].searchExams}...`;
  const searchShortLabel = lang === 'hi' ? 'खोजें' : 'Search';

  return (
    <>
      <header className="site-header no-print sticky top-0 z-50 w-full">
        <div className="site-container site-header-row flex items-center justify-between gap-2 sm:gap-3">
          <BrandLockup href={brandHref} tagline={tagline} />

          <nav
            className="hidden lg:flex items-center gap-1"
            aria-label={lang === 'hi' ? 'मुख्य नेविगेशन' : 'Primary Navigation'}
          >
            {SITE_NAV.map(({ href, label }) => {
              const isActive = resolvedActiveNavHref === href;
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  aria-current={isActive ? 'page' : undefined}
                  data-i18n={label}
                  className={`site-header-nav-link${isActive ? ' is-active' : ''}`}
                >
                  {t(lang, label)}
                </Link>
              );
            })}
          </nav>

          {children}

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {onLanguageChange && (
              <div
                className="site-header-lang-group hidden sm:inline-flex"
                role="group"
                aria-label="Language Switcher"
              >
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
            )}

            {/* Desktop Command Palette Search Trigger */}
            <button
              id="openCmdPaletteBtn"
              type="button"
              className="site-header-search hidden lg:inline-flex shrink-0 whitespace-nowrap"
              aria-label={searchAccessibleName}
              aria-keyshortcuts="Control+K"
              onClick={openPalette}
            >
              <svg
                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <span className="sr-only min-[1120px]:not-sr-only">{searchShortLabel}</span>
              <kbd aria-hidden="true">Ctrl K</kbd>
            </button>

            {/* Mobile Command Palette Search Trigger */}
            <button
              id="mobileSearchTrigger"
              type="button"
              className="site-header-icon-btn lg:hidden"
              aria-label={accessibilityCopy[lang].searchExams}
              onClick={openPalette}
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </button>

            {action}

            {resolvedUserName ? (
              <Link
                href={ROUTES.dashboard}
                prefetch={false}
                className="site-header-account-pill hidden sm:inline-flex shrink-0 items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs sm:text-[13px] font-medium border border-white/15 transition-colors"
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--site-brand)] text-[11px] font-bold tracking-tight text-white">
                  {userInitials(resolvedUserName)}
                </span>
                <span className="max-w-[130px] truncate">{resolvedUserName}</span>
              </Link>
            ) : showSignIn ? (
              <Link
                href={resolvedSignInHref}
                data-i18n="navSignIn"
                className="site-header-cta hidden sm:inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors"
              >
                <span>{t(lang, 'navSignIn')}</span>
              </Link>
            ) : null}

            <button
              type="button"
              id="mobile-menu-btn"
              onClick={() => setMenuOpen((open) => !open)}
              className="site-header-icon-btn lg:hidden"
              aria-label="Toggle Menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              <svg
                id="menu-open-icon"
                className={`h-5 w-5${menuOpen ? ' hidden' : ''}`}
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
              <svg
                id="menu-close-icon"
                className={`h-5 w-5${menuOpen ? '' : ' hidden'}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <ThemeSwitch />
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <div
          id="mobile-menu"
          className={`${menuOpen ? '' : 'hidden '}site-header-panel lg:hidden border-t`}
        >
          <div className="site-container space-y-1 py-3">
            {SITE_NAV.map(({ href, label }) => {
              const isActive = resolvedActiveNavHref === href;
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={closeMenu}
                  data-i18n={label}
                  className={`site-header-nav-link is-block${isActive ? ' is-active' : ''}`}
                >
                  {t(lang, label)}
                </Link>
              );
            })}

            {mobileSubNav && (
              <div
                className="mt-2 border-t border-white/10 pt-2 space-y-1"
                onClick={closeMenu}
              >
                {mobileSubNav}
              </div>
            )}

            {onLanguageChange && (
              <div className="sm:hidden mt-2 border-t border-white/10 pt-3 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-300">
                  {lang === 'hi' ? 'भाषा' : 'Language'}
                </span>
                <div
                  className="site-header-lang-group"
                  role="group"
                  aria-label="Mobile Language Switcher"
                >
                  {(['en', 'hi'] as const).map((language) => (
                    <button
                      key={language}
                      type="button"
                      aria-pressed={lang === language}
                      onClick={() => onLanguageChange(language)}
                      className={`site-header-lang-btn${lang === language ? ' is-active' : ''}`}
                    >
                      {language === 'en' ? 'EN' : 'हिंदी'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mobileAction && (
              <div className="sm:hidden pt-2" onClick={closeMenu}>
                {mobileAction}
              </div>
            )}

            {resolvedUserName ? (
              <div className="pt-2 border-t border-white/10 mt-2">
                <Link
                  href={ROUTES.dashboard}
                  prefetch={false}
                  onClick={closeMenu}
                  className="site-header-nav-link is-block font-semibold"
                >
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--site-brand)] text-[11px] font-bold text-white">
                    {userInitials(resolvedUserName)}
                  </span>
                  <span className="truncate">{resolvedUserName}</span>
                </Link>
              </div>
            ) : showSignIn ? (
              <div className="pt-2">
                <Link
                  href={resolvedSignInHref}
                  onClick={closeMenu}
                  data-i18n="navSignIn"
                  className="site-header-cta flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold"
                >
                  {t(lang, 'navSignIn')}
                </Link>
              </div>
            ) : null}
          </div>
        </div>

        {below}
      </header>

      <CommandPalette open={paletteOpen} onClose={closePalette} extraItems={paletteItems} />
    </>
  );
}
