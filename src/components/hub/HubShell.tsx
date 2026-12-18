'use client';
import { useState, useEffect, useRef } from 'react';
import { EXAM_HUBS, SITE_NAV } from '@/config/exams';
import { SiteHeader } from '@/components/SiteHeader';
import { ROUTES, examHubPath, testPath } from '@/config/routes';
import { trapDialogFocus } from '@/lib/focus-trap';
import { hubCopy as c, t as translate, topics } from '@/lib/i18n';
import type { CatalogTest } from '@/server/catalog';
export function HubHeader({
  ntpc = false,
  tests = [],
  start = ROUTES.rrbNtpcGraduate,
  ctaLabel = 'Live RRB NTPC',
}: {
  ntpc?: boolean;
  tests?: CatalogTest[];
  start?: string;
  ctaLabel?: string;
}) {
  const [menu, setMenu] = useState(false),
    [open, setOpen] = useState(false),
    [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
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
    if (open) {
      wasOpenRef.current = true;
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      input.current?.focus();
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      previousFocusRef.current?.focus();
    }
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
          <>
            {ntpc && (
              <nav
                aria-label="RRB NTPC Hub Navigation"
                className="hidden lg:block border-t border-white/10 bg-[#081529]/95"
              >
                <div className="mx-auto flex max-w-7xl items-center gap-4 overflow-x-auto whitespace-nowrap px-4 py-1.5 text-xs sm:px-6 lg:px-8">
                  <a href="#notification-hub" className="site-header-nav-link">
                    {c.text2025Notice}
                  </a>
                  <a href="#exam-pattern" className="site-header-nav-link">
                    {c.examPattern}
                  </a>
                  <a href="#mock-explorer" className="site-header-nav-link">
                    Shift PYQs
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
                </div>
              </nav>
            )}
            <div
              id="mobile-menu"
              onClick={() => setMenu(false)}
              className={menu ? 'site-header-panel lg:hidden border-t backdrop-blur-xl' : 'hidden'}
            >
              <div className="mx-auto max-w-7xl space-y-1 px-4 py-3">
                {SITE_NAV.map((item) => (
                  <a key={item.href} className="site-header-nav-link is-block" href={item.href}>
                    {translate('en', item.label)}
                  </a>
                ))}
                {ntpc && (
                  <div className="mt-2 border-t border-white/10 pt-2 space-y-1">
                    <a href="#notification-hub" className="site-header-nav-link is-block">
                      {c.cen062025NotificationHub}
                    </a>
                    <a href="#exam-pattern" className="site-header-nav-link is-block">
                      {c.examPattern90MinPlanner}
                    </a>
                    <a href="#mock-explorer" className="site-header-nav-link is-block">
                      Shift-Wise PYQs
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
                  </div>
                )}
              </div>
            </div>
          </>
        }
      >
        <nav className="hidden lg:flex items-center gap-0.5 min-[1152px]:gap-1" aria-label="Main navigation">
          {SITE_NAV.map((item) => (
            <a key={item.href} className="site-header-nav-link" href={item.href}>
              {translate('en', item.label)}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 min-[1152px]:gap-2">
          <button
            id="open-cmd-btn"
            onClick={() => setOpen(true)}
            type="button"
            className="site-header-search shrink-0 whitespace-nowrap"
            aria-keyshortcuts="Control+K"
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
            <span className={ntpc ? 'sr-only xl:not-sr-only' : 'sr-only min-[1120px]:not-sr-only'}>
              {c.search}
            </span>{' '}
            <kbd className="hidden sm:inline-flex" aria-hidden="true">{c.ctrlK}</kbd>
          </button>

          <button
            id="nav-start-cbt"
            onClick={() => location.assign(start)}
            type="button"
            className="site-header-cta hidden sm:inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-xl px-3 min-[1152px]:px-4 py-2 text-xs min-[1152px]:text-sm font-bold transition"
          >
            <span>{ctaLabel ?? c.startFreeCbt}</span> <span aria-hidden="true">→</span>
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
          ref={dialogRef}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 p-4 pt-[12vh] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Search"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              return;
            }
            trapDialogFocus(dialogRef.current, e);
          }}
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
                aria-label="Search exams, mocks, PYQs or topics"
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
