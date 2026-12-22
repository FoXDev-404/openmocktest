'use server';

import { revalidateTag } from 'next/cache';
import { PRACTICE_KEYS } from '@/lib/cache-keys';
import { requireUser } from '@/server/auth';
import { MAX_BODY_BYTES } from '@/server/http';
import { getPublicKvNamespace } from '@/server/kv';
import { changePassage, passageWorkspace } from '@/server/typing-editor';

export async function readPassage(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok || new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return null;
  return passageWorkspace(auth.user.id, input);
}

export async function writePassage(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok) return 'forbidden';
  if (new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return 'invalid';
  const status = await changePassage(auth.user.id, input);
  if (status === 'published') {
    try {
      revalidateTag('typing-passages');
      const store = getPublicKvNamespace();
      if (store) await Promise.all(PRACTICE_KEYS.map(key => store.delete(key)));
    } catch { return 'cache'; }
  }
  return status;
}
