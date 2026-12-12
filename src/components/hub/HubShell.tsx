'use client';
import { useState, useEffect, useRef } from 'react';
import { EXAM_HUBS, SITE_NAV } from '@/config/exams';
import { ROUTES, SOCIAL_ROUTES, examHubPath, testPath } from '@/config/routes';
import { hubCopy as c, t as translate, legalLinks, topics } from '@/lib/i18n';
import type { CatalogTest } from '@/server/catalog';
export function HubHeader({
  ntpc = false,
  tests = [],
  start = ROUTES.mockTests,
}: {
  ntpc?: boolean;
  tests?: CatalogTest[];
  start?: string;
}) {
  const [menu, setMenu] = useState(false),
    [open, setOpen] = useState(false),
    [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === 'Escape') {
        setOpen(false);
        setMenu(false);
      }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  const links = [
    ...tests.map((t) => [t.titleEn, testPath(t)]),
    ...EXAM_HUBS.map((h) => [h.name, examHubPath(h.id)]),
    ...(ntpc
      ? Object.entries(topics).flatMap(([subject, items]) =>
          items.map((topic) => [topic.name, '#syllabus-' + subject]),
        )
      : []),
  ];
  return (
    <>
      {' '}
      <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#0A192F]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href={ROUTES.home} className="group flex items-center gap-2.5 focus:outline-none">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 p-[1px] shadow-lg shadow-amber-500/20">
              <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#0A192F]">
                <svg
                  className="h-5 w-5 text-amber-400 transition-transform duration-200 group-hover:scale-110"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 11l3 3L22 4"></path>
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
                </svg>
              </div>
            </div>
            <div className="flex flex-col">
              <span className="font-display text-base font-extrabold tracking-tight text-white leading-none">
                {c.openmocktest}
                <span className="text-amber-400">{c.com}</span>
              </span>{' '}
              <span className="mt-0.5 text-[10px] font-medium uppercase tracking-widest text-slate-400">
                {c.text100FreeZeroOtp}
              </span>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-1" aria-label="RRB NTPC Hub Navigation">
            {ntpc ? (
              <>
                {' '}
                <a
                  href="#notification-hub"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  {c.text2025Notice}
                </a>
                <a
                  href="#exam-pattern"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  {c.examPattern}
                </a>
                <a
                  href="#mock-explorer"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  {c.freeMocksPyqs}
                </a>
                <a
                  href="#score-calculator"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  {c.calculator}
                </a>
                <a
                  href="#syllabus"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  {c.syllabus}
                </a>
                <a
                  href="#faqs"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  {c.faqs}
                </a>
              </>
            ) : (
              SITE_NAV.slice(0, 3).map((item) => (
                <a
                  key={item.href}
                  className="block rounded-xl px-3 py-2 text-sm font-bold text-white hover:bg-white/10"
                  href={item.href}
                >
                  {translate('en', item.label)}
                </a>
              ))
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              id="open-cmd-btn"
              onClick={() => setOpen(true)}
              type="button"
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-amber-400/50 hover:bg-white/10 hover:text-white"
              aria-label="Quick Search (Ctrl+K)"
            >
              <svg
                className="h-3.5 w-3.5 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <span className="hidden sm:inline">{c.search}</span>{' '}
              <kbd className="hidden sm:inline-flex items-center rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                {c.ctrlK}
              </kbd>
            </button>

            <button
              id="nav-start-cbt"
              onClick={() => location.assign(start)}
              type="button"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:from-amber-400 hover:to-amber-500"
            >
              <span>{c.startFreeCbt}</span> <span aria-hidden="true">→</span>
            </button>

            <button
              id="mobile-menu-btn"
              onClick={() => setMenu(!menu)}
              type="button"
              className="inline-flex lg:hidden items-center justify-center rounded-xl border border-white/15 bg-white/5 p-2.5 text-slate-200 hover:bg-white/10"
              aria-expanded={menu}
              aria-label="Toggle Menu"
            >
              <svg
                id="menu-open-icon"
                className={!menu ? 'h-5 w-5' : 'hidden'}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <line x1="4" x2="20" y1="6" y2="6" />
                <line x1="4" x2="20" y1="12" y2="12" />
                <line x1="4" x2="20" y1="18" y2="18" />
              </svg>
              <svg
                id="menu-close-icon"
                className={menu ? 'h-5 w-5' : 'hidden'}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div
          id="mobile-menu"
          onClick={() => setMenu(false)}
          className={menu ? 'lg:hidden border-t border-white/10 bg-[#0A192F]/98 backdrop-blur-xl' : 'hidden'}
        >
          <div className="mx-auto max-w-7xl space-y-1 px-4 py-3">
            {ntpc ? (
              <>
                {' '}
                <a
                  href="#notification-hub"
                  className="mobile-nav-link block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
                >
                  {c.cen062025NotificationHub}
                </a>
                <a
                  href="#exam-pattern"
                  className="mobile-nav-link block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
                >
                  {c.examPattern90MinPlanner}
                </a>
                <a
                  href="#mock-explorer"
                  className="mobile-nav-link block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
                >
                  {c.freeMocksShiftPyqs}
                </a>
                <a
                  href="#score-calculator"
                  className="mobile-nav-link block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
                >
                  {c.text13ScoreCalculator}
                </a>
                <a
                  href="#syllabus"
                  className="mobile-nav-link block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
                >
                  {c.officialSyllabus}
                </a>
                <a
                  href="#faqs"
                  className="mobile-nav-link block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
                >
                  {c.faqs}
                </a>
              </>
            ) : (
              SITE_NAV.slice(0, 3).map((item) => (
                <a
                  key={item.href}
                  className="block rounded-xl px-3 py-2 text-sm font-bold text-white hover:bg-white/10"
                  href={item.href}
                >
                  {translate('en', item.label)}
                </a>
              ))
            )}
          </div>
        </div>
      </header>
      {open && (
        <div
          id="cmd-modal"
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 p-4 pt-[12vh] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Search"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl animate-fade-slide">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
              <svg
                className="h-5 w-5 text-blue-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                id="cmd-input"
                ref={input}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                type="text"
                placeholder="Search exams, mocks, PYQs or topics..."
                className="w-full bg-transparent text-sm font-medium text-slate-900 outline-none"
              />
              <button
                id="cmd-close"
                onClick={() => setOpen(false)}
                type="button"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] font-semibold text-slate-500"
              >
                {c.esc}
              </button>
            </div>
            <div id="cmd-results" className="max-h-80 overflow-y-auto p-2 thin-scroll">
              {links
                .filter(([name]) => name?.toLowerCase().includes(query.toLowerCase()))
                .map(([name, url]) => (
                  <a
                    href={url}
                    key={name + ':' + url}
                    className="block rounded-xl p-3 text-sm font-bold hover:bg-blue-50"
                    onClick={() => setOpen(false)}
                  >
                    {name}
                  </a>
                ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
export function HubFooter() {
  return (
    <footer className="border-t border-slate-800 bg-[#0A192F] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="font-display text-base font-extrabold text-white">
              {c.openmocktest}
              <span className="text-amber-400">{c.com}</span>
            </span>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {c.text100FreeZeroOtpIndianGovernment}
            </p>
          </div>
          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {c.examHubs}
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              {EXAM_HUBS.map((h) => (
                <li key={h.id}>
                  <a className="hover:text-amber-400" href={examHubPath(h.id)}>
                    {h.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {c.joinOurGrowthLoop}
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              {Object.entries(SOCIAL_ROUTES).map(([name, url]) => (
                <li key={url}>
                  <a className="capitalize hover:text-amber-400" href={url}>
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {c.officialLegal}
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              {legalLinks.map(([name, url]) => (
                <li key={url}>
                  <a className="hover:text-amber-400" href={url}>
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-white/10 pt-5 text-center text-xs text-slate-400">
          {c.text2026OpenmocktestComIndependentExamPreparation}
        </div>
      </div>
    </footer>
  );
}
