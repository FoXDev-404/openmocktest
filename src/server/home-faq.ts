import 'server-only';
import { z } from 'zod';
import { hasDatabaseConfig } from '@/db';
import { buildSnapshot } from '@/db/faq-releases';
import { withDb } from './http';

export async function homepageSnapshot() {
  const requested = process.env.FAQ_RELEASE_ID;
  if (!requested && !hasDatabaseConfig()) return null;
  const id = requested ? z.coerce.number().int().positive().parse(requested) : undefined;
  return withDb(db => buildSnapshot(db, id));
}
