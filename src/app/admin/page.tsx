import { notFound, redirect } from 'next/navigation';
import { ROUTES } from '@/config/routes';
import { requireUser } from '@/server/auth';
import { loadStaffPage } from '@/server/staff';
import { AdminPanel } from './AdminPanel';

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminPage() {
  const auth = await requireUser();
  if (!auth.ok) redirect(ROUTES.login + '?next=' + encodeURIComponent(ROUTES.admin));
  const data = await loadStaffPage(auth.user.id);
  if (!data) notFound();
  return <AdminPanel data={data} />;
}
