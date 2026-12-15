import { buildNtpcHubMetadata, NtpcTrackHubPageView } from '@/server/ntpc-pages';

export const revalidate = 3600;

export function generateMetadata() {
  return buildNtpcHubMetadata('graduate');
}

export default function RrbNtpcGraduateHubPage() {
  return <NtpcTrackHubPageView track="graduate" />;
}
