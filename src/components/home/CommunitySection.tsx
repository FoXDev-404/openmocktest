import Link from 'next/link';
import { SOCIAL_ROUTES } from '@/config/routes';

export function CommunitySection() {
  return (
    <section id="community" className="scroll-mt-20 py-16 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-[2rem] hero-surface text-white p-7 sm:p-10 lg:p-12 overflow-hidden border border-slate-800 shadow-2xl">
          <div className="absolute inset-0 bg-dot-grid opacity-50 pointer-events-none"></div>

          <div className="relative z-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <span className="inline-block text-xs font-bold uppercase tracking-widest text-emerald-400 mb-2">
                  Free Daily Study Loop
                </span>
                <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight">
                  Never Miss a Mock, Cutoff Update, or Free PDF
                </h2>
                <p className="text-slate-300 mt-2.5 text-sm sm:text-base">
                  Join thousands of focused aspirants across our free study channels for daily quizzes,
                  shortcut videos, and weekly exam alerts.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Telegram Channel */}
              <div className="rounded-2xl bg-slate-900/80 border border-sky-500/30 hover:border-sky-400/70 p-5 flex flex-col justify-between transition-all hover:-translate-y-1">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/25 flex items-center justify-center mb-4">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0h-.056zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                    </svg>
                  </div>
                  <h3 className="font-display font-bold text-lg text-white">Telegram Channel</h3>
                  <p className="text-slate-300 text-xs sm:text-sm mt-2 leading-relaxed">
                    Daily Free Formula PDFs &amp; Instant Mock Alerts right when new sets go live.
                  </p>
                </div>
                <Link
                  prefetch={false}
                  href={SOCIAL_ROUTES.telegram}
                  className="mt-5 inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition-colors"
                >
                  Join Telegram &rarr;
                </Link>
              </div>

              {/* YouTube Channel */}
              <div className="rounded-2xl bg-slate-900/80 border border-rose-500/30 hover:border-rose-400/70 p-5 flex flex-col justify-between transition-all hover:-translate-y-1">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/25 flex items-center justify-center mb-4">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                    </svg>
                  </div>
                  <h3 className="font-display font-bold text-lg text-white">YouTube Channel</h3>
                  <p className="text-slate-300 text-xs sm:text-sm mt-2 leading-relaxed">
                    Timestamped Full Solutions &amp; 60-Sec Shortcuts for the toughest Quant &amp; Reasoning
                    shifts.
                  </p>
                </div>
                <Link
                  prefetch={false}
                  href={SOCIAL_ROUTES.youtube}
                  className="mt-5 inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs transition-colors"
                >
                  Watch Solutions &rarr;
                </Link>
              </div>

              {/* WhatsApp Channel */}
              <div className="rounded-2xl bg-slate-900/80 border border-emerald-500/30 hover:border-emerald-400/70 p-5 flex flex-col justify-between transition-all hover:-translate-y-1">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 flex items-center justify-center mb-4">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12.03 2C6.5 2 2 6.48 2 12c0 1.96.56 3.78 1.54 5.33L2 22l4.84-1.5A9.96 9.96 0 0012.03 22C17.56 22 22 17.52 22 12S17.56 2 12.03 2zm5.82 14.13c-.24.69-1.43 1.32-1.97 1.4-.5.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.32-5.07-4.52-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.02 2.1 1.34 2.4 1.49.3.15.47.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.17 1.41z" />
                    </svg>
                  </div>
                  <h3 className="font-display font-bold text-lg text-white">WhatsApp Channel</h3>
                  <p className="text-slate-300 text-xs sm:text-sm mt-2 leading-relaxed">
                    7 AM Daily Quiz &amp; Exam Notification Alerts delivered cleanly without group clutter.
                  </p>
                </div>
                <Link
                  prefetch={false}
                  href={SOCIAL_ROUTES.whatsapp}
                  className="mt-5 inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
                >
                  Follow Channel &rarr;
                </Link>
              </div>

              {/* Facebook Group */}
              <div className="rounded-2xl bg-slate-900/80 border border-indigo-500/30 hover:border-indigo-400/70 p-5 flex flex-col justify-between transition-all hover:-translate-y-1">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/25 flex items-center justify-center mb-4">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                  </div>
                  <h3 className="font-display font-bold text-lg text-white">Facebook Group</h3>
                  <p className="text-slate-300 text-xs sm:text-sm mt-2 leading-relaxed">
                    State-Wise Score &amp; Cutoff Discussions with peers preparing for the same shift.
                  </p>
                </div>
                <Link
                  prefetch={false}
                  href={SOCIAL_ROUTES.facebook}
                  className="mt-5 inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-bold text-xs transition-colors"
                >
                  Join Discussion &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
