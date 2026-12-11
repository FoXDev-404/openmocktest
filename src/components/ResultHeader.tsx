'use client';

import Link from 'next/link';
import { useState } from 'react';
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
};

function userInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? '';
  if (!first) return 'U';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? '';
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase() || 'U';
}

export function ResultHeader({ lang, onLanguageChange, signInHref, userName, activeNavHref }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="no-print sticky top-0 z-40 bg-[#0F2544] text-white border-b border-white/10 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          <Link href={ROUTES.home} className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shadow-sm ring-1 ring-white/20 group-hover:bg-blue-600 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.3" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="leading-tight">
              <span className="block text-base sm:text-lg font-extrabold tracking-tight text-white">
                Open<span className="text-[#F59E0B]">MockTest</span><span className="text-slate-300 font-semibold text-xs">.com</span>
              </span>{' '}
              <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider text-emerald-300" data-i18n="brandTag">{t(lang, 'brandTag')}</span>
            </div>
          </Link>
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            {SITE_NAV.map(({ href, label }) => {
              const isActive = activeNavHref === href;
              return (
                <Link key={href} href={href} prefetch={false} data-i18n={label} className={`px-3 py-2 text-sm rounded-lg transition-colors ${isActive ? 'font-semibold text-white bg-white/15' : 'font-medium text-slate-200 hover:text-white hover:bg-white/10'}`}>{t(lang, label)}</Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center bg-white/10 p-1 rounded-xl border border-white/15" role="group" aria-label="Language Switcher">
              {(['en', 'hi'] as const).map((language) => (
                <button key={language} id={`lang-btn-${language}`} type="button" aria-pressed={lang === language}
                  onClick={() => onLanguageChange(language)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${lang === language ? 'bg-[#F59E0B] text-[#0F2544] shadow-sm' : 'text-slate-200 hover:text-white'}`}>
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
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F59E0B] text-[10px] font-extrabold text-[#0F2544]">
                  {userInitials(userName)}
                </span>
                <span className="max-w-[120px] truncate">{userName}</span>
              </Link>
            ) : (
              <Link href={signInHref} data-i18n="navSignIn" className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-600 text-white text-xs sm:text-sm font-bold border border-blue-400/30 transition-colors">{t(lang, 'navSignIn')}</Link>
            )}
            <button type="button" id="mobile-menu-btn" onClick={() => setMenuOpen(!menuOpen)} className="lg:hidden p-2 rounded-xl bg-white/10 text-white hover:bg-white/20" aria-label="Toggle Menu" aria-expanded={menuOpen} aria-controls="mobile-menu">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
          </div>
        </div>
        <div id="mobile-menu" className={`${menuOpen ? '' : 'hidden '}lg:hidden pb-4 pt-2 border-t border-white/10 space-y-1`}>
          {SITE_NAV.map(({ href, label }) => {
            const isActive = activeNavHref === href;
            return (
              <Link key={href} href={href} prefetch={false} data-i18n={label} className={`block px-3 py-2 text-sm rounded-lg ${isActive ? 'font-semibold text-white bg-white/15' : 'font-medium text-slate-200 hover:bg-white/10'}`}>{t(lang, label)}</Link>
            );
          })}
          {userName ? (
            <Link href={ROUTES.dashboard} prefetch={false} onClick={() => setMenuOpen(false)} className="block px-3 py-2 text-sm font-bold text-[#F59E0B] hover:bg-white/10 rounded-lg">{userName}</Link>
          ) : (
            <Link href={signInHref} onClick={() => setMenuOpen(false)} data-i18n="navSignIn" className="block px-3 py-2 text-sm font-bold text-[#F59E0B] hover:bg-white/10 rounded-lg">{t(lang, 'navSignIn')}</Link>
          )}
        </div>
      </div>
    </header>
  );
}
