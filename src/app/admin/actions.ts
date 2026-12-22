'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { catalogCommand, type CatalogStatus } from '@/lib/catalog-admin';
import { recordCatalogAction } from '@/server/catalog-admin';
import { ROUTES } from '@/config/routes';
import { changeSchema, type ChangeStatus } from '@/lib/staff';
import { readAnalytics } from '@/server/admin-analytics';
import { studentAccounts, type AccountResult } from '@/server/student-accounts';
import { requireUser } from '@/server/auth';
import { changeStaff } from '@/server/staff';
import { faqCommand, type FaqResult } from '@/lib/faq-review';
import { recordFaqAction } from '@/server/faq-review';
import { releaseCommand, releaseStatus, requestRelease } from '@/server/releases';

export async function updateCatalog(input: unknown): Promise<CatalogStatus> {
  const auth = await requireUser();
  if (!auth.ok) return 'forbidden';
  const parsed = catalogCommand.safeParse(input);
  if (!parsed.success) return 'invalid';
  try {
    const result = await recordCatalogAction(auth.user.id, parsed.data);
    if (result.status === 'saved') revalidatePath(ROUTES.admin);
    if (result.invalidate) {
      try {
        revalidateTag('catalog');
        const { invalidateCatalogPublication } = await import('@/server/public-paper-cache');
        await invalidateCatalogPublication(result.invalidate.exams, result.invalidate.papers);
      } catch {
        return 'cache';
      }
    }
    return result.status;
  } catch {
    return 'failed';
  }
}

export async function getReleases() {
  const auth = await requireUser();
  return auth.ok ? releaseStatus(auth.user.id) : null;
}

export async function manageRelease(input: unknown) {
  const auth = await requireUser();
  const command = releaseCommand.safeParse(input);
  if (!auth.ok || !command.success) return false;
  return requestRelease(auth.user.id, command.data);
}

export async function updateFaq(input: unknown): Promise<FaqResult> {
  const auth = await requireUser();
  if (!auth.ok) return 'forbidden';
  const parsed = faqCommand.safeParse(input);
  if (!parsed.success) return 'invalid';
  try {
    const result = await recordFaqAction(auth.user.id, parsed.data);
    if (result === 'saved') revalidatePath(ROUTES.admin);
    return result;
  } catch {
    return 'failed';
  }
}

export async function updateTeam(input: unknown): Promise<ChangeStatus> {
  const auth = await requireUser();
  if (!auth.ok) return 'forbidden';
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) return 'invalid';
  try {
    const status = await changeStaff(auth.user.id, parsed.data);
    if (status === 'saved' || status === 'conflict') revalidatePath(ROUTES.admin);
    return status;
  } catch {
    return 'failed';
  }
}

export async function loadAnalytics(days: unknown) {
  if (typeof days !== 'number') return null;
  const auth = await requireUser();
  return auth.ok ? readAnalytics(auth.user.id, days) : null;
}

export async function manageStudent(input: unknown): Promise<AccountResult> {
  const auth = await requireUser();
  if (!auth.ok) return { mode: 'error' };
  return studentAccounts(auth.user.id, input);
}
