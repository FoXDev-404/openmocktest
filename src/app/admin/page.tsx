import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { ROUTES } from '@/config/routes';
import { routeTitleCopy } from '@/lib/i18n';
import { requireUser } from '@/server/auth';
import { loadStaffPage } from '@/server/staff';
import { readFaqHistory } from '@/server/faq-review';
import { allowedFaqActions } from '@/lib/faq-review';
import { AdminPanel } from './AdminPanel';
import { readCatalogAdmin } from '@/server/catalog-admin';

export const metadata: Metadata = {
  title: routeTitleCopy.en.admin,
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const auth = await requireUser();
  if (!auth.ok) redirect(ROUTES.login + '?next=' + encodeURIComponent(ROUTES.admin));
  const data = await loadStaffPage(auth.user.id);
  if (!data) notFound();
  const history = data.viewer.role === 'question_manager' ? null : await readFaqHistory();
  const faq = history && {
    history, allowed: allowedFaqActions(data.viewer.role, auth.user.id, history[0]?.event),
  };
  const workspace = await readCatalogAdmin(data.viewer.role, auth.user.id);
  return <AdminPanel data={data} faq={faq} workspace={workspace} />;
}
