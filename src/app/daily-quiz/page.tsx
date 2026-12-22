import { withPageSeo } from '@/lib/page-seo';
import { publishedLayout } from '@/server/page-builder';
import { PageSections } from '@/components/PageSections';
import { HubHeader, HubFooter } from '@/components/hub/HubShell';
import { DailyQuiz } from '@/components/home/DailyQuiz';
import { PracticeGuide } from '@/components/home/PracticeGuide';
import { PageJsonLd } from '@/components/PageJsonLd';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { practiceCopy } from '@/lib/i18n';

const pageInfo = {
  title: practiceCopy.quizTitle,
  description: 'Attempt 3 daily rapid-fire questions with instant answers, explanations, and zero login.',
  path: ROUTES.dailyQuiz,
};

export async function generateMetadata() {
  return withPageSeo(buildPageMetadata(pageInfo), (await publishedLayout('dailyQuiz')).seo);
}

export default async function Page() {
  const layout = await publishedLayout('dailyQuiz');
  return (
    <div className="site-page flex min-h-screen flex-col">
      <PageJsonLd {...pageInfo} {...layout.seo} />
      <HubHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="sr-only">{practiceCopy.quizTitle}</h1>
        <PageSections value={layout} sections={{
          quizWidget: <DailyQuiz standalone />,
          guide: <PracticeGuide tool="dailyQuiz" />,
        }} />
      </main>
      <HubFooter />
    </div>
  );
}
