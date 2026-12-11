import { requireUser } from '@/server/auth';
import { getDashboardSummary } from '@/server/dashboard';
import { ok, PRIVATE_NO_STORE_HEADERS } from '@/server/http';

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const summary = await getDashboardSummary(auth.user.id);
  return ok(summary, { headers: PRIVATE_NO_STORE_HEADERS });
}
