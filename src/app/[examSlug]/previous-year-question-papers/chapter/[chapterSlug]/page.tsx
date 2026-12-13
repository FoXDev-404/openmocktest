import { notFound, permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { chapterPyqPath, examPyqsPath, testPath } from '@/config/routes';
import { getExam, resolveChapterSlugAlias } from '@/server/catalog';
export const metadata = { robots: { index: false, follow: false } };
export const revalidate = 3600;
export default async function Page({
  params,
}: {
  params: Promise<{ examSlug: string; chapterSlug: string }>;
}) {
  const { examSlug, chapterSlug } = await params;
  const canonicalChapterSlug = resolveChapterSlugAlias(chapterSlug);
  if (canonicalChapterSlug !== chapterSlug) {
    permanentRedirect(chapterPyqPath(examSlug, canonicalChapterSlug));
  }
  const catalog = await getExam(examSlug, canonicalChapterSlug);
  if (!catalog) notFound();
  const paper = catalog.tests.find((t) => t.kind === 'pyq_chapter' && t.setSlug === chapterSlug);
  if (paper) return <CbtPageClient examSlug={examSlug} testSlug={paper.slug} />;

  const variants = (['en', 'hi'] as const).flatMap((lang) => {
    const test = catalog.tests.find((t) => t.kind === 'pyq_chapter' && t.setSlug === `chapter-${chapterSlug}-${lang}`);
    return test ? [{ lang, test }] : [];
  });
  const first = variants[0];
  if (!first) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader>
        <Link className="site-header-nav-link" href={examPyqsPath(examSlug)}>Previous year papers</Link>
      </SiteHeader>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <h1 className="my-4 font-display text-2xl font-extrabold">{first.test.titleEn}</h1>
        <p lang="hi" className="mb-5">{first.test.titleHi}</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {variants.map(({ lang, test }) => (
            <li key={test.slug}>
              <Link href={testPath(test)} className="site-card block p-4 font-semibold text-blue-700" lang={lang}>
                {lang === 'hi' ? `हिंदी · ${test.totalQuestions} प्रश्न` : `English · ${test.totalQuestions} questions`}
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
