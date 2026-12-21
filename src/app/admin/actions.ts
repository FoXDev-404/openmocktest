'use server';

import { revalidatePath } from 'next/cache';
import { ROUTES } from '@/config/routes';
import { changeSchema, type ChangeStatus } from '@/lib/staff';
import { requireUser } from '@/server/auth';
import { changeStaff } from '@/server/staff';
import { faqCommand, type FaqResult } from '@/lib/faq-review';
import { recordFaqAction } from '@/server/faq-review';
import { releaseCommand, releaseStatus, requestRelease } from '@/server/releases';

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
