import { Dashboard } from '@/components/dashboard/Dashboard';
import { loadDashboardReport } from '@/server/dashboard-report';

export default async function Page({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  return <Dashboard data={await loadDashboardReport(attemptId)} />;
}
