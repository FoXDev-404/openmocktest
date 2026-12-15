import { buildNtpcListMetadata, NtpcTrackListPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;

export function generateMetadata() {
  return buildNtpcListMetadata('graduate', 'pyq');
}

export default function RrbNtpcGraduatePyqListPage() {
  return <NtpcTrackListPageView track="graduate" mode="pyq" />;
}
