import type { Metadata } from 'next';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { routeTitleCopy } from '@/lib/i18n';
import { loadDashboard } from '@/server/dashboard-pages';

export const metadata: Metadata = {
  title: routeTitleCopy.en.tests,
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ after?: string | string[]; before?: string | string[] }>;
}) {
  const { after, before } = await searchParams;
  return <Dashboard data={await loadDashboard('tests', undefined, { after, before })} />;
}
