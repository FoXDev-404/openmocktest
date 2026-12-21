import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { DbClient } from './client';
import { catalogBuilds, faqEvents, faqReleases } from './schema';
import { faqKey } from '@/lib/faq-review';

type Transaction = Parameters<Parameters<DbClient['transaction']>[0]>[0];

export async function lockFaq(tx: Transaction) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${faqKey}, 0))`);
}

export async function buildSnapshot(db: DbClient, requested?: number) {
  const [row] = await db.select({
    id: faqReleases.id, eventId: faqReleases.eventId, action: faqEvents.action,
    key: faqEvents.faqKey, content: faqEvents.content,
  }).from(faqReleases).leftJoin(faqEvents, eq(faqEvents.id, faqReleases.eventId))
    .where(requested === undefined ? eq(faqReleases.state, 'live') :
      and(eq(faqReleases.id, requested), eq(faqReleases.state, 'building')))
    .orderBy(desc(faqReleases.id)).limit(1);
  if (!row) {
    if (requested !== undefined) throw new Error('Release is not building');
    return null;
  }
  if (row.eventId && (row.key !== faqKey || !row.content ||
      (row.action !== 'publish' && row.action !== 'direct'))) {
    throw new Error('Invalid FAQ publication request');
  }
  return { id: row.id, content: row.content };
}

export async function claimRelease(db: DbClient) {
  return db.transaction(async tx => {
    await lockFaq(tx);
    const [active] = await tx.select().from(catalogBuilds).where(eq(catalogBuilds.state, 'building')).limit(1);
    if (active) return null;
    const [next] = await tx.select().from(faqReleases)
      .where(inArray(faqReleases.state, ['building', 'deploying', 'queued']))
      .orderBy(faqReleases.id).limit(1);
    if (!next || next.state !== 'queued') return null;
    await tx.update(faqReleases).set({ state: 'building', updatedAt: new Date() })
      .where(eq(faqReleases.id, next.id));
    return next.id;
  });
}

type Failure = NonNullable<typeof faqReleases.$inferSelect.failure>;

export async function advanceRelease(db: DbClient, id: number, step: 'deploying' | 'live' | Failure) {
  await db.transaction(async tx => {
    await lockFaq(tx);
    const expected = step === 'deploying' || step === 'build' ? 'building' : 'deploying';
    const now = new Date();
    if (step === 'live') {
      await tx.update(faqReleases).set({ state: 'previous', updatedAt: now })
        .where(eq(faqReleases.state, 'live'));
    }
    const values = step === 'live' || step === 'deploying'
      ? { state: step } : { state: 'failed' as const, failure: step };
    const changed = await tx.update(faqReleases).set({ ...values, updatedAt: now })
      .where(and(eq(faqReleases.id, id), eq(faqReleases.state, expected))).returning({ id: faqReleases.id });
    if (!changed.length) throw new Error('Release state changed');
  });
}
