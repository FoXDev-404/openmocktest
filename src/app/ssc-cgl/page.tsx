import { buildSscCglHubMetadata, SscCglHubPageView } from '@/server/ssc-cgl-pages';

export const revalidate = 3600;

export function generateMetadata() {
  return buildSscCglHubMetadata();
}

export default function SscCglHubPage() {
  return <SscCglHubPageView />;
}
