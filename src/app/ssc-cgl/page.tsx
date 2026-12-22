import { withPageSeo } from '@/lib/page-seo';
import { publishedLayout } from '@/server/page-builder';
import { buildSscCglHubMetadata, SscCglHubPageView } from '@/server/ssc-cgl-pages';

export const revalidate = 3600;

const page = 'hub:ssc-cgl';

export async function generateMetadata() {
  return withPageSeo(buildSscCglHubMetadata(), (await publishedLayout(page)).seo);
}

export default async function SscCglHubPage() {
  return <SscCglHubPageView layout={await publishedLayout(page)} />;
}
