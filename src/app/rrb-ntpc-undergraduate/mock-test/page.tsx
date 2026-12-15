import { buildNtpcListMetadata, NtpcTrackListPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;

export function generateMetadata() {
  return buildNtpcListMetadata('undergraduate', 'mock');
}

export default function RrbNtpcUndergraduateMockListPage() {
  return <NtpcTrackListPageView track="undergraduate" mode="mock" />;
}
