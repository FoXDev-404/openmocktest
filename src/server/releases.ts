import 'server-only';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import { z } from 'zod';
import { lockFaq } from '@/db/faq-releases';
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
  return withDb(db => db.transaction(async tx => {
    const [staff] = await tx.select({ id: staffMembers.userId }).from(staffMembers)
      .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .where(and(eq(staffMembers.userId, userId), verifiedGoogle,
        inArray(staffMembers.role, ['admin', 'super_admin'])))
      .for('share', { of: staffMembers });
    if (!staff) return false;
    await lockFaq(tx);
    const [latest] = await tx.select().from(faqReleases).orderBy(desc(faqReleases.id)).limit(1);
    if (!latest || latest.id !== command.expected) return false;
    let eventId = latest.eventId;
    if (command.kind === 'retry') {
      if (latest.state !== 'failed') return false;
    } else {
      if (latest.state !== 'live' && latest.state !== 'failed') return false;
      const [target] = await tx.select().from(faqReleases)
        .where(eq(faqReleases.state, latest.state === 'live' ? 'previous' : 'live'))
        .orderBy(desc(faqReleases.id)).limit(1);
      eventId = target?.eventId ?? null;
    }
    await tx.insert(faqReleases).values({ eventId, kind: command.kind, actorId: userId });
    return true;
  }));
}
