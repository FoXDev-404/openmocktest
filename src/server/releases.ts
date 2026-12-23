import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import { z } from 'zod';
import { queueRelease } from '@/db/faq-releases';
import { faqEvents, faqReleases, staffMembers } from '@/db/schema';
import { withDb } from './http';
import { verifiedGoogle } from './staff';

export const releaseCommand = z.strictObject({
  expected: z.number().int().positive(),
  kind: z.enum(['retry', 'rollback']),
});

export async function releaseStatus(userId: string) {
  return withDb(async db => {
    const [staff] = await db.select({ role: staffMembers.role }).from(staffMembers)
      .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .where(and(eq(staffMembers.userId, userId), verifiedGoogle));
    if (!staff || staff.role === 'question_manager') return null;
    const rows = await db.select({
      id: faqReleases.id, state: faqReleases.state, kind: faqReleases.kind,
      failure: faqReleases.failure, version: faqEvents.version,
    }).from(faqReleases).leftJoin(faqEvents, eq(faqReleases.eventId, faqEvents.id))
      .orderBy(desc(faqReleases.id)).limit(10);
    return { rows, manage: staff.role === 'super_admin' || staff.role === 'admin' };
  });
}

export type ReleaseStatus = Awaited<ReturnType<typeof releaseStatus>>;

export async function requestRelease(userId: string, command: z.infer<typeof releaseCommand>) {
  return withDb(db => queueRelease(db, userId, command));
}
