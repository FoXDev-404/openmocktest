import { buildNtpcHubMetadata, NtpcTrackHubPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;

export function generateMetadata() {
  return buildNtpcHubMetadata('undergraduate');
}

export default function RrbNtpcUndergraduateHubPage() {
  return <NtpcTrackHubPageView track="undergraduate" />;
}
