'use server';

import { z } from 'zod';
import { pickerFilter } from '@/lib/paper-builder';
import { requireUser } from '@/server/auth';
import { MAX_BODY_BYTES } from '@/server/http';
import { listPapers, loadPaperDraft, pickQuestions, storePaperDraft } from '@/server/paper-builder';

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
