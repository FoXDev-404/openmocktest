import type { Metadata } from 'next';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { routeTitleCopy } from '@/lib/i18n';
import { loadDashboard } from '@/server/dashboard-pages';

export const metadata: Metadata = {
  title: routeTitleCopy.en.progress,
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string | string[];
    after?: string | string[];
    before?: string | string[];
  }>;
}) {
  const { tab, after, before } = await searchParams;
  return <Dashboard data={await loadDashboard('progress', tab, { after, before })} />;
}
