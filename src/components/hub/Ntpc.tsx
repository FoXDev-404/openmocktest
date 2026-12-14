import { hubCopy as c } from '@/lib/i18n';
import { ROUTES, testPath } from '@/config/routes';
import type { CatalogTest } from '@/server/catalog';
import { ClsSafeAdSlot } from '@/components/ads/ClsSafeAdSlot';
import { HubHeader, HubFooter } from './HubShell';
import { Calculator } from './Calculator';
import { Diagnostic } from './Diagnostic';
import { Explorer } from './Explorer';
import { Pattern } from './Pattern';
import { Syllabus } from './Syllabus';
import { Notification } from './Notification';
import { Faq } from './Faq';
import { group } from './TestCard';
function Leaderboard({ slot }: { slot?: string }) {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
      <div className="my-8 min-h-[100px]">{slot && <ClsSafeAdSlot slot={slot} />}</div>
    </section>
  );
}
export function Ntpc({ tests }: { tests: CatalogTest[] }) {
  const firstMock = tests.find((t) => t.isFree && group(t) === 'cbt1');
  const hasMocks = tests.some((t) => group(t) === 'cbt1' || group(t) === 'cbt2');
  const firstPyq =
    tests.find((t) => t.isFree && t.slug.includes('-graduate-') && t.slug.endsWith('-en')) ??
    tests.find((t) => t.isFree);
  const start = firstMock ? testPath(firstMock) : firstPyq ? testPath(firstPyq) : '#mock-explorer';
  return (
    <>
      <HubHeader
        tests={tests}
        ntpc
        start={start}
        ctaLabel={hasMocks ? c.startFreeCbt : 'Practice Live PYQ'}
      />{' '}
      <nav
        aria-label="Breadcrumb"
        className="border-b border-slate-800/80 bg-[#081529] text-xs text-slate-300"
      >
        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto whitespace-nowrap px-4 py-2 sm:px-6 lg:px-8">
          <a href={ROUTES.home} className="hover:text-white transition">
            {c.home}
          </a>
          <span className="text-slate-600">/</span>
          <a href={ROUTES.mockTests} className="hover:text-white transition">
            {c.railwayExams}
          </a>
          <span className="text-slate-600">/</span>
          <span className="font-semibold text-amber-300" aria-current="page">
            {c.rrbNtpcGraduate2026Cen06}
          </span>
        </div>
      </nav>
      <main>
        {' '}
        <section className="hero-mesh relative overflow-hidden pt-8 pb-14 sm:pt-11 sm:pb-18">
          <div className="hero-dot-grid pointer-events-none absolute inset-0"></div>

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <div className="inline-flex w-fit flex-wrap items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400"></span>
                  </span>
                  <span>{c.cen062025RailwayRecruitmentBoards}</span>
                </div>
                <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
                  {c.rrbNtpcGraduate2026}{' '}
                  <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-blue-300 bg-clip-text text-transparent">
                    {hasMocks ? c.freeMockTestsPyqs : 'Shift-Wise PYQs & Practice'}
                  </span>
                </h1>
                <div className="mt-3.5 inline-flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200">
                  <span>{c.completed}</span>
                </div>
                <p className="mt-3.5 text-sm leading-relaxed text-slate-300">{c.summary}</p>{' '}
                <div className="mt-5 rounded-2xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-md">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    <span>{c.examWindow}</span>
                    <span className="font-mono text-amber-300">{c.vacancies}</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-2 text-center">
                    {c.facts.map(([value, label]) => (
                      <div key={label} className="rounded-xl bg-[#071226]/80 py-2 border border-white/10">
                        <div className="font-mono text-xl sm:text-2xl font-extrabold text-amber-400">
                          {value}
                        </div>
                        <div className="text-[10px] uppercase text-slate-300">{label}</div>
                      </div>
                    ))}
                  </div>
                </div>{' '}
                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <a
                    id="hero-start-cbt"
                    href={hasMocks ? start : '#mock-explorer'}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-amber-500/25 transition hover:-translate-y-0.5 hover:from-amber-400 hover:to-amber-500"
                  >
                    <span>{hasMocks ? c.exploreFreeCbt1Mocks : 'Browse Shift PYQs'}</span>{' '}
                    <span aria-hidden="true">→</span>
                  </a>
                  <a
                    href="#notification-hub"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/10"
                  >
                    <span>{c.viewCen062025Details}</span>
                  </a>
                </div>
              </div>
              <Diagnostic start={start} hasMocks={hasMocks} />
            </div>
          </div>
        </section>
        <Notification />
        <Leaderboard slot={process.env.NEXT_PUBLIC_HUB_AD_SLOT_1} />
        <Pattern />
        <Explorer tests={tests} />
        <Leaderboard slot={process.env.NEXT_PUBLIC_HUB_AD_SLOT_2} />
        <Calculator />
        <Syllabus />
        <Faq />
      </main>
      <HubFooter />
    </>
  );
}
