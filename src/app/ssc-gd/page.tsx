import { buildSscGdHubMetadata, SscGdHubPageView } from '@/server/ssc-gd-pages';

export const revalidate = 3600;

export function generateMetadata() {
  return buildSscGdHubMetadata();
}

export default function SscGdHubPage() {
  return <SscGdHubPageView />;
}
