import { publishedLayout } from '@/server/page-builder';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { loadDashboard } from '@/server/dashboard-pages';
export default async function Page() {
  const [data, layout] = await Promise.all([
    loadDashboard('dashboard'),
    publishedLayout('dashboard').catch(() => undefined),
  ]);
  return <Dashboard data={data} layout={layout} />;
}
