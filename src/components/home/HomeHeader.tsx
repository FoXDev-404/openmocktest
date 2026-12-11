'use client';

import { useState } from 'react';

type HomeHeaderProps = {
  onOpenPalette: () => void;
};

export function HomeHeader({ onOpenPalette }: HomeHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-50 glass-nav border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <a href="#top" className="flex items-center gap-2.5 group focus:outline-none">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/30 ring-1 ring-white/20 group-hover:scale-105 transition-transform">
              <svg
                className="w-5 h-5 text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </div>
            <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-white">
              OpenMockTest<span className="text-blue-400 font-bold">.com</span>
            </span>
          </a>

          {/* Desktop Navigation Links */}
          <nav
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300"
            aria-label="Main Navigation"
          >
            <a href="#exams" className="hover:text-white transition-colors">
              Exams
            </a>
            <a href="#daily-quiz" className="hover:text-white transition-colors">
              Daily Challenge
            </a>
            <a href="#typing" className="hover:text-white transition-colors">
              Typing Test
            </a>
            <a href="#community" className="hover:text-white transition-colors">
              Community
            </a>
            <a href="#faq" className="hover:text-white transition-colors">
              FAQs
            </a>
          </nav>

          {/* Right Actions: Command Palette Trigger + Primary CTA */}
          <div className="hidden md:flex items-center gap-3">
            <button
              id="openCmdPaletteBtn"
              type="button"
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white text-xs sm:text-sm transition-all"
              aria-label="Open quick exam search"
              onClick={onOpenPalette}
            >
              <svg
                className="w-4 h-4 text-slate-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.1 5.1a7.5 7.5 0 0011.55 11.55z"
                />
              </svg>
              <span className="text-slate-400">Search exams...</span>{' '}
              <kbd className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-slate-300">
                Ctrl K
              </kbd>
            </button>

            <a
              href="#exams"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/25 transition-all active:scale-[0.98]"
            >
              <span>Start Free Mock</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </a>
          </div>

          {/* Mobile Quick Search + Hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              id="mobileSearchTrigger"
              type="button"
              className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-200 hover:text-white"
              aria-label="Search exams"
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
              className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-200 hover:text-white"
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
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <div
        id="mobileMenuDrawer"
        className={`${menuOpen ? '' : 'hidden '}md:hidden border-t border-slate-800 bg-navy-950/95 backdrop-blur-xl px-4 pt-3 pb-5 space-y-1.5`}
      >
        <a
          href="#exams"
          className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800/80 font-medium"
          onClick={closeMenu}
        >
          Exams
        </a>
        <a
          href="#daily-quiz"
          className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800/80 font-medium"
          onClick={closeMenu}
        >
          Daily Challenge
        </a>
        <a
          href="#typing"
          className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800/80 font-medium"
          onClick={closeMenu}
        >
          Typing Test
        </a>
        <a
          href="#community"
          className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800/80 font-medium"
          onClick={closeMenu}
        >
          Community
        </a>
        <a
          href="#faq"
          className="mobile-nav-link block px-3.5 py-2.5 rounded-xl text-slate-200 hover:bg-slate-800/80 font-medium"
          onClick={closeMenu}
        >
          FAQs
        </a>
        <div className="pt-2">
          <a
            href="#exams"
            className="mobile-nav-link flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-blue-600 text-white font-semibold shadow-lg shadow-blue-600/25"
            onClick={closeMenu}
          >
            <span>Start Free Mock</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.2"
                d="M13 7l5 5m0 0l-5 5m5-5H6"
              />
            </svg>
          </a>
        </div>
      </div>
    </header>
  );
}
