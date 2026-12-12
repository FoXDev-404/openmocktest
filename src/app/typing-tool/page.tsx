import { HubHeader, HubFooter } from '@/components/hub/HubShell';
import { TypingWidget } from '@/components/home/TypingWidget';
import { ROUTES } from '@/config/routes';
import { practiceCopy } from '@/lib/i18n';
export const metadata = { title: practiceCopy.typingTitle, alternates: { canonical: ROUTES.typingTool } };
export default function Page() {
  return (
    <>
      <HubHeader />
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <h1 className="sr-only">{practiceCopy.typingTitle}</h1>
        <TypingWidget standalone />
      </main>
      <HubFooter />
    </>
  );
}
