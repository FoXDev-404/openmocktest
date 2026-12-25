import type { Metadata } from 'next';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { routeTitleCopy } from '@/lib/i18n';
import { loadDashboard } from '@/server/dashboard-pages';

export const metadata: Metadata = {
  title: routeTitleCopy.en.bookmarks,
  robots: { index: false, follow: false },
};

export default async function Page() {
  return <Dashboard data={await loadDashboard('bookmarks')} />;
}
