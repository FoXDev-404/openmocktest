import { buildNtpcListMetadata, NtpcTrackListPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;

export function generateMetadata() {
  return buildNtpcListMetadata('graduate', 'mock');
}

export default function RrbNtpcGraduateMockListPage() {
  return <NtpcTrackListPageView track="graduate" mode="mock" />;
}
