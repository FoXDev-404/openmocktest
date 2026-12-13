import { HubHeader, HubFooter } from '@/components/hub/HubShell';
import { DailyQuiz } from '@/components/home/DailyQuiz';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { practiceCopy } from '@/lib/i18n';

export const metadata = buildPageMetadata({
  title: practiceCopy.quizTitle,
  description: 'Attempt 3 daily rapid-fire questions with instant answers, explanations, and zero login.',
  path: ROUTES.dailyQuiz,
});

export default function Page() {
  return (
    <div className="site-page flex min-h-screen flex-col">
      <HubHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="sr-only">{practiceCopy.quizTitle}</h1>
        <DailyQuiz standalone />
      </main>
      <HubFooter />
    </div>
  );
}
