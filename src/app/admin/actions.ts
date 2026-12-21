'use server';

import { revalidatePath } from 'next/cache';
import { ROUTES } from '@/config/routes';
import { changeSchema, type ChangeStatus } from '@/lib/staff';
import { requireUser } from '@/server/auth';
import { changeStaff } from '@/server/staff';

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
