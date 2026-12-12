'use client';
import { useState, useEffect, useRef } from 'react';
import { EXAM_HUBS, SITE_NAV } from '@/config/exams';
import { SiteHeader } from '@/components/SiteHeader';
import { ROUTES, examHubPath, testPath } from '@/config/routes';
import { hubCopy as c, t as translate, topics } from '@/lib/i18n';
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
      <SiteHeader
        brandHref={ROUTES.home}
        tagline={c.text100FreeZeroOtp}
        below={
          <div
            id="mobile-menu"
            onClick={() => setMenu(false)}
            className={menu ? 'site-header-panel lg:hidden border-t backdrop-blur-xl' : 'hidden'}
          >
            <div className="mx-auto max-w-7xl space-y-1 px-4 py-3">
              {ntpc ? (
                <>
                  {' '}
                  <a href="#notification-hub" className="site-header-nav-link is-block">
                    {c.cen062025NotificationHub}
                  </a>
                  <a href="#exam-pattern" className="site-header-nav-link is-block">
                    {c.examPattern90MinPlanner}
                  </a>
                  <a href="#mock-explorer" className="site-header-nav-link is-block">
                    {c.freeMocksShiftPyqs}
                  </a>
                  <a href="#score-calculator" className="site-header-nav-link is-block">
                    {c.text13ScoreCalculator}
                  </a>
                  <a href="#syllabus" className="site-header-nav-link is-block">
                    {c.officialSyllabus}
                  </a>
                  <a href="#faqs" className="site-header-nav-link is-block">
                    {c.faqs}
                  </a>
                </>
              ) : (
                SITE_NAV.slice(0, 3).map((item) => (
                  <a key={item.href} className="site-header-nav-link is-block" href={item.href}>
                    {translate('en', item.label)}
                  </a>
                ))
              )}
            </div>
          </div>
        }
      >
        <nav className="hidden lg:flex items-center gap-1" aria-label="RRB NTPC Hub Navigation">
          {ntpc ? (
            <>
              {' '}
              <a href="#notification-hub" className="site-header-nav-link">
                {c.text2025Notice}
              </a>
              <a href="#exam-pattern" className="site-header-nav-link">
                {c.examPattern}
              </a>
              <a href="#mock-explorer" className="site-header-nav-link">
                {c.freeMocksPyqs}
              </a>
              <a href="#score-calculator" className="site-header-nav-link">
                {c.calculator}
              </a>
              <a href="#syllabus" className="site-header-nav-link">
                {c.syllabus}
              </a>
              <a href="#faqs" className="site-header-nav-link">
                {c.faqs}
              </a>
            </>
          ) : (
            SITE_NAV.slice(0, 3).map((item) => (
              <a key={item.href} className="site-header-nav-link" href={item.href}>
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
            className="site-header-search"
            aria-label="Quick Search (Ctrl+K)"
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <span className="hidden sm:inline">{c.search}</span>{' '}
            <kbd className="hidden sm:inline-flex">{c.ctrlK}</kbd>
          </button>

          <button
            id="nav-start-cbt"
            onClick={() => location.assign(start)}
            type="button"
            className="site-header-cta hidden sm:inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold transition"
          >
            <span>{c.startFreeCbt}</span> <span aria-hidden="true">→</span>
          </button>

          <button
            id="mobile-menu-btn"
            onClick={() => setMenu(!menu)}
            type="button"
            className="site-header-icon-btn lg:hidden"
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
      </SiteHeader>
      {open && (
        <div
          id="cmd-modal"
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 p-4 pt-[12vh] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Search"
        >
          <div className="site-dialog w-full max-w-xl overflow-hidden animate-fade-slide">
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
export { SiteFooter as HubFooter } from '@/components/SiteFooter';
