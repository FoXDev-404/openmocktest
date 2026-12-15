import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { EXAM_HUBS, SITE_NAV } from '@/config/exams';
import {
  chapterPyqPath,
  examPyqsPath,
  testPath,
} from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { t } from '@/lib/i18n';
import { formatTopicTitleEn } from '@/lib/question-prose';
import { getExam, resolveChapterSlugAlias } from '@/server/catalog';

function resolveDisplayExamLabel(examSlug: string): string {
  const hub = EXAM_HUBS.find((item) => item.id === examSlug);
  if (hub) return hub.name;
  if (examSlug === 'rrb-ntpc-undergraduate') return 'RRB NTPC Undergraduate';
  if (examSlug === 'rrb-ntpc-graduate' || examSlug === 'rrb-ntpc') return 'RRB NTPC Graduate';
  return examSlug.toUpperCase();
}

export async function buildChapterDrillMetadata(
  examSlug: string,
  chapterSlug: string,
): Promise<Metadata> {
  const canonicalChapterSlug = resolveChapterSlugAlias(chapterSlug);
  const catalog = await getExam(examSlug, canonicalChapterSlug);
  const matchedPaper = catalog?.tests.find(
    (item) => item.kind === 'pyq_chapter' && item.setSlug === canonicalChapterSlug,
  );
  const readableChapter = formatTopicTitleEn(canonicalChapterSlug.replace(/-/g, ' '));
  const examLabel = resolveDisplayExamLabel(examSlug);

  return buildPageMetadata({
    title: matchedPaper
      ? `${examLabel} — ${matchedPaper.slug.endsWith('-hi') ? matchedPaper.titleHi : formatTopicTitleEn(matchedPaper.titleEn)}`
      : `${examLabel} — ${readableChapter} Chapter PYQ Drill`,
    description: matchedPaper
      ? `Practice ${examLabel} ${formatTopicTitleEn(matchedPaper.titleEn)} (${matchedPaper.totalQuestions} questions) free online with instant detailed solutions.`
      : `Practice previous year ${readableChapter} questions for ${examLabel} in English and Hindi with instant chapter-wise analytics.`,
    path: chapterPyqPath(examSlug, canonicalChapterSlug),
    noindex: Boolean(matchedPaper),
  });
}

export async function ChapterDrillPageView({
  examSlug,
  chapterSlug,
}: {
  examSlug: string;
  chapterSlug: string;
}) {
  const canonicalChapterSlug = resolveChapterSlugAlias(chapterSlug);
  if (canonicalChapterSlug !== chapterSlug) {
    permanentRedirect(chapterPyqPath(examSlug, canonicalChapterSlug));
  }

  const catalog = await getExam(examSlug, canonicalChapterSlug);
  if (!catalog) notFound();

  const paper = catalog.tests.find(
    (item) => item.kind === 'pyq_chapter' && item.setSlug === chapterSlug,
  );
  if (paper) {
    const initialLang = paper.slug.endsWith('-hi') ? 'hi' : 'en';
    return (
      <>
        {initialLang === 'hi' && <script>{`document.documentElement.lang='hi';`}</script>}
        <CbtPageClient
          examSlug={paper.examSlug}
          publicHubSlug={examSlug}
          testSlug={paper.slug}
          initialLang={initialLang}
        />
      </>
    );
  }

  const variants = (['en', 'hi'] as const).flatMap((lang) => {
    const found = catalog.tests.find(
      (item) => item.kind === 'pyq_chapter' && item.setSlug === `chapter-${chapterSlug}-${lang}`,
    );
    return found ? [{ lang, test: found }] : [];
  });
  const first = variants[0];
  if (!first) notFound();

  const trackHint =
    examSlug === 'rrb-ntpc-undergraduate' ? 'rrb-ntpc-undergraduate-chapter' : first.test.slug;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader tagline="100% Free • Zero OTP">
        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {SITE_NAV.map(({ href, label }) => (
            <Link key={href} href={href} prefetch={false} className="site-header-nav-link">
              {t('en', label)}
            </Link>
          ))}
        </nav>
        <Link
          className="site-header-cta hidden sm:inline-flex items-center px-4 py-2 text-xs font-bold whitespace-nowrap"
          href={examPyqsPath(examSlug)}
        >
          All PYQ Papers →
        </Link>
      </SiteHeader>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <h1 className="my-4 font-display text-2xl font-extrabold">
          {formatTopicTitleEn(first.test.titleEn)}
        </h1>
        <p lang="hi" className="mb-5">
          {first.test.titleHi}
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {variants.map(({ lang, test }) => {
            const drillHref = testPath({
              examSlug,
              kind: 'pyq_chapter',
              setSlug: test.setSlug,
              slug: trackHint,
            });
            return (
              <li key={test.slug}>
                <Link
                  href={drillHref}
                  className="site-card block p-4 font-semibold text-blue-700"
                  lang={lang}
                >
                  {lang === 'hi'
                    ? `हिंदी · ${test.totalQuestions} प्रश्न`
                    : `English · ${test.totalQuestions} questions`}
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
