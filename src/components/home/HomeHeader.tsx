'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SiteHeader } from '@/components/SiteHeader';
import { ROUTES } from '@/config/routes';
import { accessibilityCopy, BRAND_TAGLINE } from '@/lib/i18n';

type HomeHeaderProps = {
  onOpenPalette: () => void;
};

export function HomeHeader({ onOpenPalette }: HomeHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <SiteHeader
      brandHref="#top"
      tagline={BRAND_TAGLINE}
      below={
        <div
          id="mobileMenuDrawer"
          className={`${menuOpen ? '' : 'hidden '}site-header-panel lg:hidden border-t px-4 pt-3 pb-5 space-y-1.5`}
        >
          <a
            href="#exams"
            className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 font-medium"
            onClick={closeMenu}
          >
            Exams
          </a>
          <Link
            href={ROUTES.dailyQuiz}
            className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 font-medium"
            onClick={closeMenu}
          >
            Daily Challenge
          </Link>
          <a
            href="#typing"
            className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 font-medium"
            onClick={closeMenu}
          >
            Typing Test
          </a>
          <a
            href="#community"
            className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 font-medium"
            onClick={closeMenu}
          >
            Community
          </a>
          <a
            href="#faq"
            className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-white/10 font-medium"
            onClick={closeMenu}
          >
            FAQs
          </a>
          <div className="pt-2">
            <Link
              href={ROUTES.login}
              className="site-header-cta mobile-nav-link flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold"
              onClick={closeMenu}
            >
              <span>Sign In</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </Link>
          </div>
        </div>
      }
    >
      {/* Desktop Navigation Links */}
      <nav className="hidden lg:flex items-center gap-1 min-[1152px]:gap-2" aria-label="Main Navigation">
        <a href="#exams" className="site-header-nav-link">
          Exams
        </a>
        <Link href={ROUTES.dailyQuiz} className="site-header-nav-link">
          Daily Challenge
        </Link>
        <a href="#typing" className="site-header-nav-link">
          Typing Test
        </a>
        <a href="#community" className="site-header-nav-link">
          Community
        </a>
        <a href="#faq" className="site-header-nav-link">
          FAQs
        </a>
      </nav>

      {/* Right Actions: Command Palette Trigger + Primary CTA */}
      <div className="hidden lg:flex items-center gap-2.5 min-[1152px]:gap-3">
        <button
          id="openCmdPaletteBtn"
          type="button"
          className="site-header-search"
          aria-keyshortcuts="Control+K"
          onClick={onOpenPalette}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.1 5.1a7.5 7.5 0 0011.55 11.55z"
            />
          </svg>
          <span className="sr-only min-[1120px]:not-sr-only">{accessibilityCopy.en.searchExams}...</span> <kbd aria-hidden="true">Ctrl K</kbd>
        </button>

        <Link
          href={ROUTES.login}
          className="site-header-cta inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 px-3.5 min-[1152px]:px-4 py-2 rounded-xl text-[13px] min-[1152px]:text-sm font-semibold transition-all active:scale-[0.98]"
        >
          <span>Sign In</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.2"
              d="M13 7l5 5m0 0l-5 5m5-5H6"
            />
          </svg>
        </Link>
      </div>

      {/* Mobile Quick Search + Hamburger */}
      <div className="flex lg:hidden items-center gap-2">
        <button
          id="mobileSearchTrigger"
          type="button"
          className="site-header-icon-btn"
          aria-label={accessibilityCopy.en.searchExams}
          onClick={onOpenPalette}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.1 5.1a7.5 7.5 0 0011.55 11.55z"
            />
          </svg>
        </button>
        <button
          id="mobileMenuBtn"
          type="button"
          className="site-header-icon-btn"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <svg
            id="menuIconOpen"
            className={`w-5 h-5${menuOpen ? ' hidden' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          <svg
            id="menuIconClose"
            className={`w-5 h-5${menuOpen ? '' : ' hidden'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </SiteHeader>
  );
}
