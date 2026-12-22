'use server';

import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { requireUser } from '@/server/auth';
import { bankCommand, bankFilter, parseQuestionFile } from '@/lib/question-bank';
import { importBank, questionDetail, recordQuestion, searchBank } from '@/server/question-bank';
import { MAX_BODY_BYTES } from '@/server/http';

function fits(input: unknown) {
  return new TextEncoder().encode(JSON.stringify(input)).length <= MAX_BODY_BYTES;
}

export async function findQuestions(input: unknown) {
  const auth = await requireUser();
  const filter = bankFilter.safeParse(input);
  return auth.ok && filter.success ? searchBank(auth.user.id, filter.data) : null;
}

export async function getQuestion(id: string) {
  const auth = await requireUser();
  return auth.ok && z.uuid().safeParse(id).success ? questionDetail(auth.user.id, id) : null;
}

export async function changeQuestion(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok) return { status: 'forbidden' } as const;
  if (!fits(input)) return { status: 'large' } as const;
  const parsed = bankCommand.safeParse(input);
  if (!parsed.success) return { status: 'invalid', fields: parsed.error.issues.map(i => i.path.join('.')).slice(0, 6) } as const;
  const result = await recordQuestion(auth.user.id, parsed.data);
  if (result.invalidate) {
    try {
      revalidateTag('catalog');
      const { invalidateCatalogPublication } = await import('@/server/public-paper-cache');
      await invalidateCatalogPublication(result.invalidate.exams, result.invalidate.papers);
    } catch {
      return { status: 'cache' } as const;
    }
  }
  return { status: result.status };
}

export async function importQuestions(input: unknown, preview: boolean) {
  const auth = await requireUser();
  if (!auth.ok) return { status: 'forbidden' } as const;
  if (!fits(input)) return { status: 'large' } as const;
  if (typeof preview !== 'boolean') return { status: 'invalid' } as const;
  const parsed = parseQuestionFile(input);
  if (!parsed.success) return { status: 'invalid', fields: parsed.error.issues.map(i => i.path.join('.')).slice(0, 6) } as const;
  const result = await importBank(auth.user.id, parsed.data, preview);
  if (result.status !== 'saved') return { status: result.status };
  return { status: 'saved', count: parsed.data.length, sample: parsed.data.slice(0, 3).map(q => q.external_id) } as const;
}
