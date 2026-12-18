import { HubHeader, HubFooter } from '@/components/hub/HubShell';
import { TypingWidget } from '@/components/home/TypingWidget';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { practiceCopy } from '@/lib/i18n';

export const metadata = buildPageMetadata({
  title: practiceCopy.typingTitle,
  description: 'Practice live exam typing speed (WPM), keystroke accuracy, and backspace control with zero login.',
  path: ROUTES.typingTool,
});

export default function Page() {
  return (
    <div className="site-page flex min-h-screen flex-col">
      <HubHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="sr-only">{practiceCopy.typingTitle}</h1>
        <TypingWidget standalone />
      </main>
      <HubFooter />
    </div>
  );
}
