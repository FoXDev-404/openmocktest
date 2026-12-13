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
import { SITE_URL, buildPageMetadata } from '@/config/site';
import { getChapterDirectories, getExam, getExamPublishedCounts } from '@/server/catalog';
import { catalogCopy as c, hubCopy, legalPages } from '@/lib/i18n';
import { HubHeader, HubFooter } from './HubShell';
import { TestCard } from './TestCard';
import { Ntpc } from './Ntpc';

const shell = 'mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6';
const card = 'site-card p-5 sm:p-6 shadow-card space-y-4';
const title = 'font-display text-2xl font-extrabold tracking-tight sm:text-3xl';
type View = 'hub' | 'mock' | 'pyq';
export type ExamProps = { params: Promise<{ examSlug: string }> };
export function examMetadata(slug: string, view: View) {
  const hub = EXAM_HUBS.find((h) => h.id === slug);
  if (!hub) notFound();
  const name = hub.name + ' ' + (view === 'hub' ? c.practice : c[view]);
  const canonical =
    view === 'hub' ? examHubPath(slug) : view === 'mock' ? examMockTestsPath(slug) : examPyqsPath(slug);
  return {
    ...buildPageMetadata({ title: name, description: name + ' • ' + hubCopy.free, path: canonical }),
    robots: { index: true, follow: true },
  };
}
function Schema({ slug, name }: { slug: string; name: string }) {
  const url = new URL(examHubPath(slug), SITE_URL);
  const graph = [
    { '@type': 'WebPage', name, url: url.href },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: c.home, item: url.origin + '/' },
        { '@type': 'ListItem', position: 2, name, item: url.href },
      ],
    },
    ...(slug === 'rrb-ntpc'
      ? [
          {
            '@type': 'FAQPage',
            mainEntity: hubCopy.faq.map(([name, text]) => ({
              '@type': 'Question',
              name,
              acceptedAnswer: { '@type': 'Answer', text },
            })),
          },
        ]
      : []),
  ];
  return (
    <script type="application/ld+json">
      {JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c')}
    </script>
  );
}
export async function ExamPage({ slug, view }: { slug: string; view: View }) {
  const hub = EXAM_HUBS.find((h) => h.id === slug);
  if (!hub) notFound();
  const catalog = await getExam(slug);
  const chapters = view === 'pyq' ? await getChapterDirectories(slug) : [];
  const tests = catalog?.tests ?? [];
  const name = catalog?.exam.nameEn ?? hub.name;
  const schema = view === 'hub' ? <Schema slug={slug} name={name} /> : null;
  if (view === 'hub' && slug === 'rrb-ntpc')
    return (
      <>
        {schema}
        <Ntpc tests={tests} />
      </>
    );
  const first = tests.find(
    (t) => t.isFree && (view === 'hub' || (view === 'mock') === !t.kind.startsWith('pyq')),
  );
  const hasContent =
    Boolean(first) || (view === 'pyq' && chapters.length > 0);
  const start = first ? testPath(first) : hasContent ? '#chapter-drills' : examHubPath('rrb-ntpc');
  const groups = ['full', 'pyq_shift', 'subject', 'pyq_subject'] as const;
  return (
    <>
      {schema}
      <HubHeader tests={tests} start={start} />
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
            ) : (
              <div className="inline-flex flex-wrap items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-100">
                <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 font-bold uppercase tracking-wider text-amber-300">
                  Coming Soon
                </span>
                <span>Papers for this exam are being prepared.</span>
                <a
                  href={examHubPath('rrb-ntpc')}
                  className="font-bold text-white underline underline-offset-2 hover:text-amber-200"
                >
                  Practice Live RRB NTPC Papers →
                </a>
              </div>
            )}
          </div>
        </section>
        <div className={shell}>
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
              return (
                <section
                  className={card + ' scroll-mt-24'}
                  key={kind}
                  id={subject && view !== 'hub' ? 'subject-wise' : kind}
                >
                  <h2 className="font-display text-xl font-bold">
                    {c[kind]} ({rows.length > 0 ? rows.length : kind === 'pyq_subject' && chapters.length > 0 ? chapters.length : 0})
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
                              <span>{chapter.languages.map((l) => (l === 'hi' ? 'हिंदी' : 'EN')).join(' · ')} →</span>
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : (
                    rows.length === 0 && <p>{c.empty}</p>
                  )}
                  <div
                    className={
                      view === 'hub' ? 'space-y-3' : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'
                    }
                  >
                    {(view === 'hub' ? rows.slice(0, 5) : rows).map((test) => (
                      <TestCard test={test} key={test.slug} />
                    ))}
                  </div>
                  {view === 'hub' && (
                    <a className="block font-bold text-blue-700" href={href}>
                      {hubCopy.view}
                    </a>
                  )}
                </section>
              );
            })}
          </div>
          {view === 'hub' && catalog && catalog.sections.length > 0 && (
            <section className={card}>
              <h2 className={title}>{c.pattern}</h2>
              <table className="site-table w-full text-left">
                <tbody>
                  {catalog.sections.map((row) => (
                    <tr key={row.id} className="border-t">
                      <th className="py-3">
                        {row.nameEn}
                        <br />
                        {row.nameHi}
                      </th>
                      <td>
                        {row.questionCount} {c.questions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      </main>
      <HubFooter />
    </>
  );
}
export async function GlobalList({ view }: { view: 'mock' | 'pyq' }) {
  const groups = Array.from(new Set(EXAM_HUBS.map((h) => h.categoryLabel)));
  const counts = await getExamPublishedCounts();
  return (
    <>
      <HubHeader start="#exams" />
      <main id="exams" className={shell}>
        <h1 className={title}>{c[view]}</h1>
        {groups.map((group) => (
          <section className={card} key={group}>
            <h2 className="font-display text-xl font-bold">{group}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {EXAM_HUBS.filter((h) => h.categoryLabel === group).map((h) => {
                const stat = counts[h.id];
                const total = stat
                  ? view === 'pyq'
                    ? stat.pyqs + stat.drills
                    : stat.mocks
                  : 0;
                const badgeLabel =
                  view === 'pyq' && stat && (stat.pyqs > 0 || stat.drills > 0)
                    ? `${stat.pyqs} Shifts • ${stat.drills} Drills`
                    : total > 0
                      ? `${total} Live`
                      : 'Coming Soon';
                return (
                  <a
                    key={h.id}
                    href={view === 'mock' ? examMockTestsPath(h.id) : examPyqsPath(h.id)}
                    className="flex items-center justify-between gap-3 rounded-2xl border p-4 font-semibold hover:border-blue-300"
                  >
                    <span>{h.name} →</span>
                    <span
                      className={
                        total > 0
                          ? 'shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700'
                          : 'shrink-0 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600'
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
      <HubHeader />
      <main className={shell}>
        <article className={card}>
          <h1 className={title}>{name}</h1>
          <p className="max-w-3xl leading-relaxed">{body}</p>
          {page === 'contact' && (
            <div className="space-y-4 pt-2">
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
                        className="inline-flex items-center rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-blue-700 hover:bg-blue-100"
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
            <a className="block text-blue-700" href="https://policies.google.com/technologies/partner-sites">
              {c.privacy}
            </a>
          )}
          <a className="block text-blue-700" href={ROUTES.home}>
            {c.home}
          </a>
        </article>
      </main>
      <HubFooter />
    </>
  );
}
