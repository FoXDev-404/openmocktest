import Link from 'next/link';
import { ROUTES, SOCIAL_ROUTES, examHubPath } from '@/config/routes';

export function SiteFooter() {
  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: Brand & Mission */}
          <div className="space-y-4">
            <a href="#top" className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/25">
                <svg
                  className="w-5 h-5 text-white"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              </div>
              <span className="font-display font-extrabold text-xl tracking-tight text-white">
                OpenMockTest<span className="text-blue-400">.com</span>
              </span>
            </a>

            <p className="text-sm text-slate-400 leading-relaxed">
              100% free exam practice built for Indian government exam aspirants. Zero logins, zero
              paywalls.
            </p>

            {/* Social Icon Links */}
            <div className="flex items-center gap-2.5 pt-1">
              <a
                href={SOCIAL_ROUTES.telegram}
                className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 hover:border-sky-500/60 hover:text-sky-400 flex items-center justify-center transition-colors"
                aria-label="Telegram"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0h-.056zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
              </a>
              <a
                href={SOCIAL_ROUTES.youtube}
                className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 hover:border-rose-500/60 hover:text-rose-400 flex items-center justify-center transition-colors"
                aria-label="YouTube"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </a>
              <a
                href={SOCIAL_ROUTES.whatsapp}
                className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 hover:border-emerald-500/60 hover:text-emerald-400 flex items-center justify-center transition-colors"
                aria-label="WhatsApp"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.03 2C6.5 2 2 6.48 2 12c0 1.96.56 3.78 1.54 5.33L2 22l4.84-1.5A9.96 9.96 0 0012.03 22C17.56 22 22 17.52 22 12S17.56 2 12.03 2zm5.82 14.13c-.24.69-1.43 1.32-1.97 1.4-.5.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.32-5.07-4.52-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.02 2.1 1.34 2.4 1.49.3.15.47.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.17 1.41z" />
                </svg>
              </a>
              <a
                href={SOCIAL_ROUTES.facebook}
                className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/60 hover:text-indigo-400 flex items-center justify-center transition-colors"
                aria-label="Facebook"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Column 2: SSC & Railway Hubs */}
          <div>
            <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4">
              SSC &amp; Railway Hubs
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link prefetch={false} href={examHubPath('ssc-gd')} className="hover:text-white transition-colors">
                  SSC GD Constable Mocks
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('ssc-cgl')} className="hover:text-white transition-colors">
                  SSC CGL Tier 1 &amp; 2
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('ssc-chsl')} className="hover:text-white transition-colors">
                  SSC CHSL (10+2) Sets
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('ssc-mts')} className="hover:text-white transition-colors">
                  SSC MTS Practice Sets
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('rrb-ntpc')} className="hover:text-white transition-colors">
                  RRB NTPC CBT 1 &amp; 2
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('rrb-group-d')} className="hover:text-white transition-colors">
                  RRB Group D Mock Tests
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Police, State & Banking */}
          <div>
            <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4">
              Police, State &amp; Banking
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link prefetch={false} href={examHubPath('up-police')} className="hover:text-white transition-colors">
                  UP Police Constable
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('bihar-police')} className="hover:text-white transition-colors">
                  Bihar Police Constable
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('delhi-police')} className="hover:text-white transition-colors">
                  Delhi Police Executive
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('upsssc-pet')} className="hover:text-white transition-colors">
                  UPSSSC PET Practice
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('ibps-po')} className="hover:text-white transition-colors">
                  IBPS PO &amp; Clerk
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={examHubPath('sbi-clerk')} className="hover:text-white transition-colors">
                  SBI PO &amp; Clerk
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Tools & Trust Pages */}
          <div>
            <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4">
              Tools &amp; Trust Pages
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link prefetch={false} href={ROUTES.typingTool} className="hover:text-white transition-colors">
                  Free Typing Speed Test
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={ROUTES.dailyQuiz} className="hover:text-white transition-colors">
                  Daily Current Affairs Quiz
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={ROUTES.about} className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={ROUTES.contact} className="hover:text-white transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={ROUTES.privacyPolicy} className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={ROUTES.terms} className="hover:text-white transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link prefetch={false} href={ROUTES.disclaimer} className="hover:text-white transition-colors">
                  Disclaimer
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-12 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>&copy; 2026 OpenMockTest.com. All rights reserved.</p>
          <p>
            Independent exam practice portal &mdash; not affiliated with SSC, RRB, IBPS, or any government
            body.
          </p>
        </div>
      </div>
    </footer>
  );
}
