import { Fragment } from 'react';
import type { Layout, PageSeo } from '@/lib/page-builder';
import { DataTable } from '@/components/AccessibleTable';
import { BilingualText } from '@/components/BilingualText';
import { HubSections } from '@/components/PageSections';
import { notFound } from 'next/navigation';
import { EXAM_HUBS } from '@/config/exams';
import {
  SOCIAL_ROUTES,
  ROUTES,
  chapterPyqPath,
  examHubPath,
  examMockTestsPath,
  examPyqsPath,
  testPath,
  type SocialRouteKey,
} from '@/config/routes';
import { SITE_URL, buildPageMetadata, legalPageDescriptions } from '@/config/site';
import { getChapterDirectories, getExam, getExamPublishedCounts } from '@/server/catalog';
import { catalogCopy as c, hubCopy, legalPages } from '@/lib/i18n';
import { PageJsonLd } from '@/components/PageJsonLd';
import { HubHeader, HubFooter } from './HubShell';
import { TestCard } from './TestCard';
import { Explorer } from './Explorer';
import { ContactReportForm } from './ContactReportForm';

const shell = 'mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6';
const card = 'site-card p-5 sm:p-6 shadow-card space-y-4';
const title = 'font-display text-2xl font-extrabold tracking-tight sm:text-3xl';
type View = 'hub' | 'mock' | 'pyq';
export type ExamProps = { params: Promise<{ examSlug: string }> };
export async function examMetadata(slug: string, view: View) {
  const hub = EXAM_HUBS.find((h) => h.id === slug);
  if (!hub) notFound();
  const counts = await getExamPublishedCounts();
  const hasDbCounts = Object.keys(counts).length > 0;
  const stat = counts[slug];
  const viewCount = stat
    ? view === 'hub'
      ? stat.mocks + stat.pyqs + stat.drills
      : view === 'mock'
        ? stat.mocks
        : stat.pyqs + stat.drills
    : null;
  const shouldIndex = !hasDbCounts || (viewCount !== null && viewCount > 0);
  const name = hub.name + ' ' + (view === 'hub' ? c.practice : c[view]);
  const canonical =
    view === 'hub' ? examHubPath(slug) : view === 'mock' ? examMockTestsPath(slug) : examPyqsPath(slug);
  return {
    ...buildPageMetadata({ title: name, description: name + ' • ' + hubCopy.free, path: canonical }),
    robots: { index: shouldIndex, follow: true },
  };
}
function Schema({ slug, name, seo }: { slug: string; name: string; seo?: PageSeo }) {
  const url = new URL(examHubPath(slug), SITE_URL);
  const graph = [
    { '@type': 'WebPage', name: seo?.title ?? name, description: seo?.description, url: url.href },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: c.home, item: url.origin + '/' },
        { '@type': 'ListItem', position: 2, name, item: url.href },
      ],
    },
  ];
  return (
    <script type="application/ld+json">
      {JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c')}
    </script>
  );
}
export async function ExamPage({ slug, view, layout }: { slug: string; view: View; layout?: Layout }) {
  const hub = EXAM_HUBS.find((h) => h.id === slug);
  if (!hub) notFound();
  const catalog = await getExam(slug);
  const chapters = view === 'pyq' ? await getChapterDirectories(slug) : [];
  const tests = catalog?.tests ?? [];
  const name = catalog?.exam.nameEn ?? hub.name;
  const schema = view === 'hub' ? <Schema slug={slug} name={name} seo={layout?.seo} /> : null;
  const first = tests.find(
    (t) => t.isFree && (view === 'hub' || (view === 'mock') === !t.kind.startsWith('pyq')),
  );
  const hasChapterDrills = view === 'pyq' && chapters.length > 0;
  const hasPyqRows = tests.some((test) => test.kind.startsWith('pyq'));
  const hasShiftRows = tests.some((test) => test.kind === 'pyq_shift');
  const start = first
    ? testPath(first)
    : hasChapterDrills
      ? '#chapter-drills'
      : hasPyqRows
        ? examPyqsPath(slug)
        : ROUTES.rrbNtpcGraduate;
  const groups = ['full', 'pyq_shift', 'subject', 'pyq_subject'] as const;
  const ctaLabel = first
    ? view === 'mock'
      ? hubCopy.startFreeCbt
      : 'Practice Live PYQ'
    : hasChapterDrills
      ? 'Browse Chapter Drills'
      : hasPyqRows
        ? 'Practice Live PYQ'
        : 'Live RRB NTPC';
  return (
    <>
      {schema}
      <HubHeader tests={tests} start={start} ctaLabel={ctaLabel} />
      <main>
        <section className="hero-mesh text-white">
          <div className={shell}>
            <a href={examHubPath(slug)} className="text-amber-300">
              {name}
            </a>
            <h1 className={title}>
              {name} {view === 'hub' ? c.practice : c[view]}
            </h1>
            {first ? (
              <a
                className="inline-flex rounded-2xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-slate-950"
                href={start}
              >
                {c.quick} →
              </a>
            ) : hasPyqRows ? (
              <div className="inline-flex flex-wrap items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-100">
                <span>Full mocks for this exam are being prepared.</span>
                <a
                  href={examPyqsPath(slug)}
                  className="font-bold text-white underline underline-offset-2 hover:text-amber-200"
                >
                  Practice Live {name} PYQs →
                </a>
              </div>
            ) : (
              <div className="inline-flex flex-wrap items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-100">
                <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 font-bold uppercase tracking-wider text-amber-300">
                  Coming Soon
                </span>
                <span>Papers for this exam are being prepared.</span>
                <a
                  href={ROUTES.rrbNtpcGraduate}
                  className="font-bold text-white underline underline-offset-2 hover:text-amber-200"
                >
                  Practice Live RRB NTPC Papers →
                </a>
              </div>
            )}
          </div>
        </section>
        <div className={shell}>
          <HubSections layout={layout} papers={
          <div id="papers" className={view === 'hub' ? 'grid gap-6 lg:grid-cols-2' : 'space-y-6'}>
            {groups.map((kind) => {
              const pyq = kind.startsWith('pyq'),
                subject = kind.endsWith('subject');
              if (view !== 'hub' && pyq !== (view === 'pyq')) return null;
              const rows = tests.filter(
                (test) => test.kind === kind || (kind === 'pyq_subject' && test.kind === 'pyq_chapter'),
              );
              const href =
                (pyq ? examPyqsPath(slug) : examMockTestsPath(slug)) + (subject ? '#subject-wise' : '');
              const headingCount =
                rows.length > 0
                  ? kind === 'pyq_shift'
                    ? `${new Set(rows.map((r) => r.slug.replace(/-(en|hi)$/, ''))).size} shifts · ${rows.length} papers`
                    : rows.length
                  : kind === 'pyq_subject' && chapters.length > 0
                    ? chapters.length
                    : 0;
              const isEmptySection =
                rows.length === 0 && !(kind === 'pyq_subject' && chapters.length > 0);
              if (
                isEmptySection &&
                ((view === 'hub' && tests.length > 0) ||
                  (view === 'pyq' && kind === 'pyq_subject' && hasShiftRows) ||
                  (view === 'mock' && hasPyqRows))
              ) {
                return null;
              }
              return (
                <section
                  className={card + ' scroll-mt-24'}
                  key={kind}
                  id={subject && view !== 'hub' ? 'subject-wise' : kind}
                >
                  <h2 className="font-display text-xl font-bold">
                    {c[kind]}
                    {headingCount ? ` (${headingCount})` : ''}
                  </h2>
                  {rows.length === 0 && kind === 'pyq_subject' && chapters.length > 0 ? (
                    <div id="chapter-drills" className="space-y-4">
                      <p className="text-sm text-slate-600">
                        {chapters.length} topic-wise previous-year chapter drills available in English &amp; Hindi:
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {chapters.map((chapter) => (
                          <a
                            key={chapter.chapterSlug}
                            href={chapterPyqPath(slug, chapter.chapterSlug)}
                            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-blue-300 hover:bg-white"
                          >
                            <div>
                              <div className="text-sm font-bold text-slate-900">{chapter.titleEn}</div>
                              <div lang="hi" className="mt-0.5 text-xs text-slate-600">
                                {chapter.titleHi}
                              </div>
                            </div>
                            <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-blue-700">
                              <span>{chapter.totalQuestions} Qs</span>
                              <span>
                                {chapter.languages.map((l, idx) => (
                                  <Fragment key={l}>
                                    {idx > 0 ? ' · ' : null}
                                    <BilingualText text={l === 'hi' ? 'हिंदी' : 'EN'} lang={l} />
                                  </Fragment>
                                ))}{' '}
                                →
                              </span>
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : kind === 'pyq_shift' && view === 'pyq' && rows.length > 24 ? (
                    <Explorer tests={rows} examName={name} />
                  ) : (
                    <>
                      {rows.length === 0 && <p>{c.empty}</p>}
                      <div
                        className={
                          view === 'hub' ? 'space-y-3' : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'
                        }
                      >
                        {(view === 'hub' ? rows.slice(0, 5) : rows).map((test) => (
                          <TestCard test={test} key={test.slug} />
                        ))}
                      </div>
                    </>
                  )}
                  {view === 'hub' &&
                    (isEmptySection ? (
                      <a
                        className="block font-bold text-blue-700"
                        href={ROUTES.rrbNtpcGraduate}
                      >
                        Practice live RRB NTPC papers →
                      </a>
                    ) : (
                      <a className="block font-bold text-blue-700" href={href}>
                        {hubCopy.view}
                      </a>
                    ))}
                </section>
              );
            })}
          </div>
          } guide={view === 'hub' && catalog && catalog.sections.length > 0 && (
            <section className={card}>
              <h2 className={title}>{c.pattern}</h2>
              <DataTable caption={c.pattern} captionVisuallyHidden className="site-table w-full text-left">
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Section</th>
                    <th scope="col">{c.questions}</th>
                  </tr>
                </thead>
                <tbody>
                  {catalog.sections.map((row) => (
                    <tr key={row.id} className="border-t">
                      <th scope="row" className="py-3">
                        <BilingualText
                          primary={row.nameEn}
                          secondary={row.nameHi}
                          primaryLang="en"
                          secondaryLang="hi"
                          separator={<br />}
                        />
                      </th>
                      <td>
                        {row.questionCount} {c.questions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </section>
          )} />
        </div>
      </main>
      <HubFooter />
    </>
  );
}
export function formatCatalogBadgeLabel(
  shiftsCount: number,
  drillsCount: number,
  total: number,
): string {
  const parts: string[] = [];
  if (shiftsCount > 0) {
    parts.push(`${shiftsCount} ${shiftsCount === 1 ? 'Shift' : 'Shifts'}`);
  }
  if (drillsCount > 0) {
    parts.push(`${drillsCount} ${drillsCount === 1 ? 'Drill' : 'Drills'}`);
  }
  if (parts.length > 0) {
    return parts.join(' • ');
  }
  return total > 0 ? `${total} Live` : 'Coming Soon';
}

export async function GlobalList({ view }: { view: 'mock' | 'pyq' }) {
  const groups = Array.from(new Set(EXAM_HUBS.map((h) => h.categoryLabel)));
  const counts = await getExamPublishedCounts();
  return (
    <>
      <HubHeader
        start={view === 'pyq' ? '#exams' : ROUTES.rrbNtpcGraduate}
        ctaLabel={view === 'pyq' ? 'Browse Live PYQs' : 'Live RRB NTPC'}
      />
      <main id="exams" className={shell}>
        <h1 className={title}>{c[view]}</h1>
        {groups.map((group) => (
          <section className={card} key={group}>
            <h2 className="font-display text-xl font-bold">{group}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {EXAM_HUBS.filter((h) => h.categoryLabel === group).map((h) => {
                const stat = counts[h.id];
                const shiftsCount = stat?.shifts ?? stat?.pyqs ?? 0;
                const drillsCount = stat?.uniqueDrills ?? stat?.drills ?? 0;
                const total = stat
                  ? view === 'pyq'
                    ? shiftsCount + drillsCount
                    : stat.mocks
                  : 0;
                const liveCount =
                  stat && (shiftsCount > 0 || drillsCount > 0)
                    ? shiftsCount + drillsCount
                    : total;
                const badgeLabel = formatCatalogBadgeLabel(shiftsCount, drillsCount, total);
                return (
                  <a
                    key={h.id}
                    href={view === 'mock' ? examMockTestsPath(h.id) : examPyqsPath(h.id)}
                    className="flex items-center justify-between gap-3 rounded-2xl border p-4 font-semibold hover:border-blue-300"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate">{h.name}</span>
                      <span className="shrink-0" aria-hidden="true">→</span>
                    </span>
                    <span
                      className={
                        liveCount > 0
                          ? 'shrink-0 whitespace-nowrap rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700'
                          : 'shrink-0 whitespace-nowrap rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600'
                      }
                    >
                      {badgeLabel}
                    </span>
                  </a>
                );
              })}
            </div>
          </section>
        ))}
      </main>
      <HubFooter />
    </>
  );
}
export function LegalPage({ page }: { page: keyof typeof legalPages }) {
  const [name, body] = legalPages[page];
  const channelLabels: Record<SocialRouteKey, string> = {
    facebook: 'Facebook Study Group',
    telegram: 'Telegram Alerts & PDFs',
    whatsapp: 'WhatsApp Mock Channel',
    youtube: 'YouTube Video Solutions',
    instagram: 'Instagram Quick Reels',
  };
  return (
    <>
      <PageJsonLd
        path={ROUTES[page]}
        title={name}
        description={legalPageDescriptions[page]}
        type={page === 'about' ? 'AboutPage' : page === 'contact' ? 'ContactPage' : 'WebPage'}
      />
      <HubHeader />
      <main className={shell}>
        <article className={card}>
          <h1 className={title}>{name}</h1>
          <p className="max-w-3xl leading-relaxed">{body}</p>
          {page === 'contact' && (
            <div className="space-y-4 pt-2">
              <ContactReportForm />
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-2">
                <h2 className="font-display font-bold text-slate-900">
                  Question Error &amp; Correction Checklist
                </h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Exam name (for example, RRB NTPC Graduate) and Mock / Shift title</li>
                  <li>Question number and language (English or Hindi)</li>
                  <li>What looks incorrect (answer key, option text, translation, or diagram)</li>
                  <li>Keep personal details, passwords, OTPs, and application numbers private</li>
                </ul>
              </div>
              <div>
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Official Community Channels
                </h2>
                <ul className="flex flex-wrap gap-3 text-sm font-semibold">
                  {(Object.entries(SOCIAL_ROUTES) as [SocialRouteKey, string][]).map(([key, href]) => (
                    <li key={key}>
                      <a
                        className="inline-flex items-center max-sm:min-h-[44px] rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-blue-700 hover:bg-blue-100"
                        href={href}
                      >
                        {channelLabels[key]} →
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {page === 'privacyPolicy' && (
            <div className="space-y-4 pt-2 text-sm text-slate-700 max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Last updated: 14 December 2026 &bull; Privacy contact:{' '}
                <a className="text-blue-700 underline" href="mailto:support@openmocktest.com">
                  support@openmocktest.com
                </a>
              </p>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">1. Guest vs. Signed-In Data</h2>
                <p>
                  Guests can take every mock, shift paper, chapter drill, daily quiz, and typing drill with zero
                  login, phone number, or OTP. Unsynced test progress and answers are stored locally in your
                  browser storage, while submitted answers are graded on our server to return your scorecard.
                </p>
                <p>
                  If you optionally sign in with Google, your account ID, display name, profile preferences, saved
                  attempts, chapter accuracy statistics, and question bookmarks are stored in your account.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">2. Service Processors</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Cloudflare Workers &amp; R2:</strong> edge hosting, caching, and static exam assets.
                  </li>
                  <li>
                    <strong>Supabase (PostgreSQL &amp; Auth):</strong> optional Google PKCE sign-in, session
                    cookies, and saved attempt/bookmark storage.
                  </li>
                  <li>
                    <strong>Google AdSense (when enabled):</strong> ad delivery and measurement cookies on non-CBT
                    informational pages only (never inside timed test screens).
                  </li>
                </ul>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">3. Retention &amp; Deletion</h2>
                <p>
                  Guest data remains only in your browser and can be cleared anytime from browser settings.
                  Signed-in users can permanently delete their account and saved records directly from Dashboard
                  settings or by contacting{' '}
                  <a className="text-blue-700 underline" href="mailto:support@openmocktest.com">
                    support@openmocktest.com
                  </a>
                  .
                </p>
              </div>
              <a className="block font-semibold text-blue-700" href="https://policies.google.com/technologies/partner-sites">
                {c.privacy} →
              </a>
            </div>
          )}
          {page === 'about' && (
            <div className="space-y-4 pt-2 text-sm text-slate-700 max-w-3xl">
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">1. What we offer</h2>
                <p>
                  Timed CBT mocks that mirror the real exam interface, shift-wise previous-year papers for
                  RRB NTPC, chapter-wise drills, a daily quiz, a typing-speed tool, and a revision notebook
                  built from your own mistakes — in English and Hindi.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">2. Guest-first, always free</h2>
                <p>
                  Every mock, paper, drill, quiz, and typing test works with zero login and zero OTP, forever.
                  Optional Google sign-in only adds saved history, cross-device sync, bookmarks with notes, and
                  an auto-filled scorecard.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">3. Reviewed previous-year content</h2>
                <p>
                  Previous-year papers and practice material are prepared offline and grouped by chapter.
                  NTPC practice editions may include adapted or reconstructed questions and original practice
                  items. The question display identifies these items.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">4. How to use the practice results</h2>
                <p>
                  Start with a timed shift paper to see how you handle the complete exam format. When you
                  submit it, compare questions you got wrong with the ones you left unanswered. The first
                  group can help you spot topics you misunderstood. The second can point to questions to
                  revisit for pacing, calculation time, or confidence.
                </p>
                <p>
                  Use the chapter table to choose a focused drill. Review the explanation, try a similar
                  question, then return to another shift paper to see whether you can apply the same method
                  under time pressure. If you sign in, your saved attempts make it easier to compare repeated
                  practice and find bookmarks again across devices.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">5. Report a question</h2>
                <p>
                  If an answer, translation, or diagram seems wrong, use the report link in the question or
                  visit the Contact page. Include the exam, date and shift, question number, language, and a
                  short explanation of the issue. Use the recruiting authority&apos;s notice to confirm official
                  eligibility, dates, and scoring rules.
                </p>
              </div>
            </div>
          )}
          {page === 'terms' && (
            <div className="space-y-4 pt-2 text-sm text-slate-700 max-w-3xl">
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">1. Personal practice use</h2>
                <p>
                  Use OpenMockTest for your own exam preparation. Do not disrupt the service, access another
                  person&apos;s records, or copy and redistribute site material without permission.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">2. Scores are estimates</h2>
                <p>
                  Mock scores and chapter analytics are practice estimates only. Eligibility, deadlines, cutoffs,
                  and results are decided solely by the recruiting authority — always check the official notice.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">3. Optional accounts</h2>
                <p>
                  Google sign-in is optional. You are responsible for activity on your account, and you can
                  permanently delete your account and saved records anytime from Dashboard settings.
                </p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900">4. Changes to these terms</h2>
                <p>
                  These terms may be updated as the platform grows. Continued use of the site after a change
                  means you accept the updated terms.
                </p>
              </div>
            </div>
          )}
          <a className="flex w-fit items-center max-sm:min-h-[44px] text-blue-700" href={ROUTES.home}>
            {c.home}
          </a>
        </article>
      </main>
      <HubFooter />
    </>
  );
}
