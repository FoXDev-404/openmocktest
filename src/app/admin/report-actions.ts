'use server';

import { requireUser } from '@/server/auth';
import { MAX_BODY_BYTES } from '@/server/http';
import { manageReport, reportInbox } from '@/server/question-reports';

export async function readReports(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok || new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return null;
  return reportInbox(auth.user.id, input);
}

export async function updateReport(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok) return 'forbidden';
  if (new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return 'invalid';
  return manageReport(auth.user.id, input);
}
