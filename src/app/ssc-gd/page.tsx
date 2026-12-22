import { withPageSeo } from '@/lib/page-seo';
import { publishedLayout } from '@/server/page-builder';
import { buildSscGdHubMetadata, SscGdHubPageView } from '@/server/ssc-gd-pages';

export const revalidate = 3600;

const page = 'hub:ssc-gd';

export async function generateMetadata() {
  return withPageSeo(buildSscGdHubMetadata(), (await publishedLayout(page)).seo);
}

export default async function SscGdHubPage() {
  return <SscGdHubPageView layout={await publishedLayout(page)} />;
}
