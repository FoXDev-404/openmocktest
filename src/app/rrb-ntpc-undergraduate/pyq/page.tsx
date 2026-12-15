import { buildNtpcListMetadata, NtpcTrackListPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;

export function generateMetadata() {
  return buildNtpcListMetadata('undergraduate', 'pyq');
}

export default function RrbNtpcUndergraduatePyqListPage() {
  return <NtpcTrackListPageView track="undergraduate" mode="pyq" />;
}
