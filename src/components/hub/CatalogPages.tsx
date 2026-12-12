import { notFound } from 'next/navigation';
import { EXAM_HUBS } from '@/config/exams';
import {
  SOCIAL_ROUTES,
  ROUTES,
  examHubPath,
  examMockTestsPath,
  examPyqsPath,
  testPath,
} from '@/config/routes';
import { getExam } from '@/server/catalog';
import { catalogCopy as c, hubCopy, legalPages } from '@/lib/i18n';
import { HubHeader, HubFooter } from './HubShell';
import { TestCard } from './TestCard';
import { Ntpc } from './Ntpc';

const shell = 'mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6';
const card = 'rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-card space-y-4';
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
    title: name,
    description: name + ' • ' + hubCopy.free,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: { title: name, url: canonical },
  };
}
function Schema({ slug, name }: { slug: string; name: string }) {
  const url = new URL(examHubPath(slug), process.env.NEXT_PUBLIC_SITE_URL || 'https://openmocktest.com');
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
  const start = first ? testPath(first) : '#papers';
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
            <a
              className="inline-flex rounded-2xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-slate-950"
              href={start}
            >
              {c.quick} →
            </a>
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
                    {c[kind]} ({rows.length})
                  </h2>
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
              <table className="w-full text-left">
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
export function GlobalList({ view }: { view: 'mock' | 'pyq' }) {
  const groups = Array.from(new Set(EXAM_HUBS.map((h) => h.categoryLabel)));
  return (
    <>
      <HubHeader start="#exams" />
      <main id="exams" className={shell}>
        <h1 className={title}>{c[view]}</h1>
        {groups.map((group) => (
          <section className={card} key={group}>
            <h2 className="font-display text-xl font-bold">{group}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {EXAM_HUBS.filter((h) => h.categoryLabel === group).map((h) => (
                <a
                  key={h.id}
                  href={view === 'mock' ? examMockTestsPath(h.id) : examPyqsPath(h.id)}
                  className="rounded-2xl border p-4 font-semibold hover:border-blue-300"
                >
                  {h.name} →
                </a>
              ))}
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
  return (
    <>
      <HubHeader />
      <main className={shell}>
        <article className={card}>
          <h1 className={title}>{name}</h1>
          <p className="max-w-3xl leading-relaxed">{body}</p>
          {page === 'contact' && (
            <a className="block text-blue-700" href={SOCIAL_ROUTES.facebook}>
              {c.facebook}
            </a>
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
