import 'server-only';
import { and, desc, eq, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import type { DbClient } from '@/db/client';
import { faqEvents, profiles, staffMembers } from '@/db/schema';
import { allowedFaqActions, faqKey, type FaqCommand, type FaqResult } from '@/lib/faq-review';
import { withDb } from './http';
import { verifiedGoogle } from './staff';

export async function readFaqHistory() {
  return withDb(db => db.select({ event: faqEvents, name: profiles.displayName })
    .from(faqEvents).leftJoin(profiles, eq(profiles.id, faqEvents.actorId))
    .where(eq(faqEvents.faqKey, faqKey))
    .orderBy(desc(faqEvents.sequence)).limit(25));
}

export type FaqHistory = Awaited<ReturnType<typeof readFaqHistory>>;

export async function recordFaqAction(
  actorId: string, command: FaqCommand, dbOverride?: DbClient,
): Promise<FaqResult> {
  return withDb(db => db.transaction(async tx => {
    const [member] = await tx.select({ role: staffMembers.role }).from(staffMembers)
      .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .where(and(eq(staffMembers.userId, actorId), verifiedGoogle))
      .for('share', { of: staffMembers });
    if (!member || member.role === 'question_manager') return 'forbidden';

    // Serialise even the first draft, when there is no row to lock yet.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${faqKey}, 0))`);
    const [current] = await tx.select().from(faqEvents)
      .where(eq(faqEvents.faqKey, faqKey)).orderBy(desc(faqEvents.sequence)).limit(1);
    if ((current?.id ?? null) !== command.expected) return 'conflict';
    const allowed = allowedFaqActions(member.role, actorId, current);
    if (!allowed.includes(command.action)) return 'forbidden';

    const content = command.action === 'save' ? command.content : current?.content;
    if (!content) return 'invalid';
    const version = current?.version ?? 0;
    await tx.insert(faqEvents).values({
      faqKey, actorId, content, action: command.action,
      sequence: (current?.sequence ?? 0) + 1,
      version: command.action === 'save' ? version + 1 : version,
      authorId: command.action === 'save' ? actorId : current?.authorId ?? actorId,
      reason: command.action === 'return' ? command.reason : null,
    });
    return 'saved';
  }), dbOverride);
}
