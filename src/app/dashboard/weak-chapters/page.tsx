import { Dashboard } from '@/components/dashboard/Dashboard';
import { loadDashboard } from '@/server/dashboard-pages';
export default async function Page() {
  return <Dashboard data={await loadDashboard('weakChapters')} />;
}
