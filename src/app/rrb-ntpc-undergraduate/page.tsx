import { withPageSeo } from '@/lib/page-seo';
import { publishedLayout } from '@/server/page-builder';
import { buildNtpcHubMetadata, NtpcTrackHubPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;

const page = 'hub:rrb-ntpc-undergraduate';

export async function generateMetadata() {
  return withPageSeo(buildNtpcHubMetadata('undergraduate'), (await publishedLayout(page)).seo);
}

export default async function RrbNtpcUndergraduateHubPage() {
  return <NtpcTrackHubPageView layout={await publishedLayout(page)} track="undergraduate" />;
}
