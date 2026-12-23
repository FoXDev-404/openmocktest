import { Dashboard } from '@/components/dashboard/Dashboard';
import { loadDashboard } from '@/server/dashboard-pages';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ after?: string | string[]; before?: string | string[] }>;
}) {
  const { after, before } = await searchParams;
  return <Dashboard data={await loadDashboard('tests', undefined, { after, before })} />;
}
