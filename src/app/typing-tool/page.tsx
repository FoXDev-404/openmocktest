import { withPageSeo } from '@/lib/page-seo';
import { publishedLayout } from '@/server/page-builder';
import { PageSections } from '@/components/PageSections';
import { HubHeader, HubFooter } from '@/components/hub/HubShell';
import { TypingWidget } from '@/components/home/TypingWidget';
import { PracticeGuide } from '@/components/home/PracticeGuide';
import { PageJsonLd } from '@/components/PageJsonLd';
import { ROUTES } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { practiceCopy } from '@/lib/i18n';

const pageInfo = {
  title: practiceCopy.typingTitle,
  description: 'Practice live exam typing speed (WPM), keystroke accuracy, and backspace control with zero login.',
  path: ROUTES.typingTool,
};

export async function generateMetadata() {
  return withPageSeo(buildPageMetadata(pageInfo), (await publishedLayout('typingTool')).seo);
}

export default async function Page() {
  const layout = await publishedLayout('typingTool');
  return (
    <div className="site-page flex min-h-screen flex-col">
      <PageJsonLd {...pageInfo} {...layout.seo} />
      <HubHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="sr-only">{practiceCopy.typingTitle}</h1>
        <PageSections value={layout} sections={{
          typingWidget: <TypingWidget standalone />,
          guide: <PracticeGuide tool="typing" />,
        }} />
      </main>
      <HubFooter />
    </div>
  );
}
