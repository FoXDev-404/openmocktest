'use server';

import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { pickerFilter } from '@/lib/paper-builder';
import { requireUser } from '@/server/auth';
import { MAX_BODY_BYTES } from '@/server/http';
import { listPapers, loadPaperDraft, pickQuestions, reviewPaper, storePaperDraft } from '@/server/paper-builder';

export async function getPapers() {
  const auth = await requireUser();
  return auth.ok ? listPapers(auth.user.id) : null;
}

export async function getDraft(id: string) {
  const auth = await requireUser();
  return auth.ok && z.uuid().safeParse(id).success ? loadPaperDraft(auth.user.id, id) : null;
}

export async function getCandidates(input: unknown) {
  const auth = await requireUser();
  const parsed = pickerFilter.safeParse(input);
  return auth.ok && parsed.success ? pickQuestions(auth.user.id, parsed.data) : null;
}

export async function saveDraft(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok) return { status: 'forbidden' } as const;
  if (new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return { status: 'invalid' } as const;
  return storePaperDraft(auth.user.id, input);
}

export async function changePaper(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok) return 'forbidden';
  if (new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return 'invalid';
  const result = await reviewPaper(auth.user.id, input);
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
}
