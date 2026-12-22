'use server';

import { requireUser } from '@/server/auth';
import { MAX_BODY_BYTES, withDb } from '@/server/http';
import { pageName } from '@/lib/page-builder';
import { imageLibrary, storeImage } from '@/server/page-media';
import { layoutStaff, pageWorkspace, recordPage } from '@/server/page-builder';

export async function loadLayout(input: unknown) {
  const auth = await requireUser();
  const page = pageName.safeParse(input);
  if (!auth.ok || !page.success) return null;
  return pageWorkspace(auth.user.id, page.data);
}

export async function updateLayout(input: unknown) {
  const auth = await requireUser();
  if (!auth.ok) return 'forbidden';
  if (new TextEncoder().encode(JSON.stringify(input)).length > MAX_BODY_BYTES) return 'invalid';
  return recordPage(auth.user.id, input);
}

async function canManageImages() {
  const auth = await requireUser();
  if (!auth.ok) return false;
  const role = await withDb(db => layoutStaff(db, auth.user.id));
  return role === 'content_editor' || role === 'super_admin';
}

export async function browseImages(cursor?: string) {
  return await canManageImages() ? imageLibrary(cursor) : null;
}

export async function uploadImage(file: File) {
  return await canManageImages() ? storeImage(file) : null;
}
