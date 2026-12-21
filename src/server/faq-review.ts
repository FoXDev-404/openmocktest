import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { lockFaq } from '@/db/faq-releases';
import { authUsers } from 'drizzle-orm/supabase';
import type { DbClient } from '@/db/client';
import { faqEvents, faqReleases, profiles, staffMembers } from '@/db/schema';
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
    await lockFaq(tx);
    const [current] = await tx.select().from(faqEvents)
      .where(eq(faqEvents.faqKey, faqKey)).orderBy(desc(faqEvents.sequence)).limit(1);
    if ((current?.id ?? null) !== command.expected) return 'conflict';
    const allowed = allowedFaqActions(member.role, actorId, current);
    if (!allowed.includes(command.action)) return 'forbidden';
    if (command.action === 'publish' || command.action === 'direct') {
      const [latest] = await tx.select().from(faqReleases).orderBy(desc(faqReleases.id)).limit(1);
      if (latest && ['queued', 'building', 'deploying'].includes(latest.state)) return 'busy';
    }

    const content = command.action === 'save' ? command.content : current?.content;
    if (!content) return 'invalid';
    const version = current?.version ?? 0;
    const [event] = await tx.insert(faqEvents).values({
      faqKey, actorId, content, action: command.action,
      sequence: (current?.sequence ?? 0) + 1,
      version: command.action === 'save' ? version + 1 : version,
      authorId: command.action === 'save' ? actorId : current?.authorId ?? actorId,
      reason: command.action === 'return' ? command.reason : null,
    }).returning({ id: faqEvents.id });
    if (!event) throw new Error('FAQ event could not be recorded');
    if (command.action === 'publish' || command.action === 'direct') {
      await tx.insert(faqReleases).values({ eventId: event.id, actorId, kind: 'publish' });
    }
    return 'saved';
  }), dbOverride);
}
