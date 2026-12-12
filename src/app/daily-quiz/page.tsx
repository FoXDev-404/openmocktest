import { HubHeader, HubFooter } from '@/components/hub/HubShell';
import { DailyQuiz } from '@/components/home/DailyQuiz';
import { ROUTES } from '@/config/routes';
import { practiceCopy } from '@/lib/i18n';
export const metadata = { title: practiceCopy.quizTitle, alternates: { canonical: ROUTES.dailyQuiz } };
export default function Page() {
  return (
    <>
      <HubHeader />
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <h1 className="sr-only">{practiceCopy.quizTitle}</h1>
        <DailyQuiz standalone />
      </main>
      <HubFooter />
    </>
  );
}
