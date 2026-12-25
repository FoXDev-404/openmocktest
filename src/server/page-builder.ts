import 'server-only';
import { cache } from 'react';
import { randomUUID } from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import { hasDatabaseConfig } from '@/db';
import type { DbClient } from '@/db/client';
import { catalogBuilds, catalogEvents, staffMembers } from '@/db/schema';
import { pageLayoutKvKey } from '@/lib/cache-keys';
import { complete, initialLayout, isDynamicPage, layout, pageActions, pageCommand, type Layout, type PageCommand, type PageName } from '@/lib/page-builder';
import { withDb } from './http';
import { deletePublicKvKey, readPublicKvJson, writePublicKvJson } from './kv';
import { verifiedGoogle } from './staff';

const PAGE_LAYOUT_KV_TTL_SECONDS = 3600;

type CachedPageLayout = { kind: 'default' } | { kind: 'layout'; layout: unknown };

function parseCachedLayout(page: PageName, cached: unknown): Layout | null {
  if (!cached || typeof cached !== 'object') return null;
  const entry = cached as Partial<CachedPageLayout>;
  if (entry.kind === 'default') return initialLayout(page);
  if (entry.kind !== 'layout') return null;
  const parsed = layout.safeParse(entry.layout);
  if (!parsed.success || parsed.data.page !== page || !complete(parsed.data)) return null;
  return parsed.data;
}

type Reader = Pick<DbClient, 'select'>;
function pageFilter(page: PageName) {
  return sql`${catalogEvents.content}->>'kind' = 'page' and ${catalogEvents.content} #>> '{layout,page}' = ${page}`;
}
export async function layoutStaff(db: Reader, actor: string) {
  const [row] = await db.select({ role: staffMembers.role }).from(staffMembers)
    .innerJoin(authUsers, eq(staffMembers.userId, authUsers.id))
    .where(and(eq(staffMembers.userId, actor), verifiedGoogle)).for('share', { of: staffMembers });
  return row?.role === 'question_manager' ? undefined : row?.role;
}
// Metadata and page content must use the same release within one render.
export const publishedLayout = cache(async function publishedLayout(page: PageName, override?: DbClient) {
  const kvKey = pageLayoutKvKey(page);
  if (!override) {
    const cached = parseCachedLayout(page, await readPublicKvJson<CachedPageLayout>(kvKey));
    if (cached) return cached;
    if (!hasDatabaseConfig()) return initialLayout(page);
  }
  const resolved = await withDb(async db => {
    const [row] = await db.select({ content: catalogEvents.content }).from(catalogEvents)
      .where(and(pageFilter(page), eq(catalogEvents.action, 'publish')))
      .orderBy(desc(catalogEvents.sequence)).limit(1);
    if (row?.content.kind !== 'page') return null;
    const parsed = layout.parse(row.content.layout);
    if (!complete(parsed)) throw new Error('Incomplete public layout');
    return parsed;
  }, override);
  if (!override) {
    await writePublicKvJson(
      kvKey,
      resolved ? { kind: 'layout', layout: resolved } : { kind: 'default' },
      PAGE_LAYOUT_KV_TTL_SECONDS,
    );
  }
  return resolved ?? initialLayout(page);
});

export async function pageWorkspace(actor: string, page: PageName, override?: DbClient) {
  return withDb(async db => {
    const role = await layoutStaff(db, actor);
    if (!role) return null;
    const rows = await db.select().from(catalogEvents).where(pageFilter(page))
      .orderBy(desc(catalogEvents.sequence)).limit(15);
    const history = rows.flatMap(row => row.content.kind === 'page' ? [{
      id: row.id, sequence: row.sequence, action: row.action, reason: row.reason,
      layout: row.content.layout, at: row.createdAt.toISOString(),
    }] : []);
    return { history, allowed: pageActions(role, actor, rows[0]) };
  }, override);
}

type RecordPageStatus = 'saved' | 'invalid' | 'forbidden' | 'conflict' | 'mediaMissing';

function hasCustomImages(value: Layout) {
  return value.blocks.some(block => block.type === 'card' && block.image && block.image.key !== 'site');
}

function validatePageTransition(
  role: NonNullable<Awaited<ReturnType<typeof layoutStaff>>>,
  actor: string,
  cmd: PageCommand,
  current: typeof catalogEvents.$inferSelect | undefined,
) {
  if ((current?.id ?? null) !== cmd.expected) return { ok: false as const, status: 'conflict' as const };
  if (!pageActions(role, actor, current).includes(cmd.action)) return { ok: false as const, status: 'forbidden' as const };
  const value = cmd.action === 'save' ? cmd.layout : current?.content.kind === 'page' ? current.content.layout : null;
  if (!value || value.page !== cmd.page || (cmd.action !== 'save' && !complete(value))) {
    return { ok: false as const, status: 'invalid' as const };
  }
  return { ok: true as const, value };
}

async function commitRecordPage(db: DbClient, actor: string, cmd: PageCommand): Promise<RecordPageStatus> {
  return db.transaction(async tx => {
    const role = await layoutStaff(tx, actor);
    if (!role) return 'forbidden';
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    const [current] = await tx.select().from(catalogEvents).where(pageFilter(cmd.page))
      .orderBy(desc(catalogEvents.sequence)).limit(1);
    const checked = validatePageTransition(role, actor, cmd, current);
    if (!checked.ok) return checked.status;
    const [saved] = await tx.insert(catalogEvents).values({
      actorId: actor, targetId: current?.targetId ?? randomUUID(), sequence: (current?.sequence ?? 0) + 1,
      authorId: cmd.action === 'save' ? actor : current?.authorId ?? actor,
      baseline: '', action: cmd.action, content: { kind: 'page', layout: checked.value },
      reason: cmd.action === 'return' ? cmd.reason : null,
    }).returning({ id: catalogEvents.id });
    if (!saved) throw new Error('Missing page revision');
    if (cmd.action === 'publish' && !isDynamicPage(cmd.page)) await tx.insert(catalogBuilds).values({ eventId: saved.id });
    return 'saved';
  });
}

export async function recordPage(actor: string, input: unknown, override?: DbClient): Promise<RecordPageStatus> {
  const parsed = pageCommand.safeParse(input);
  if (!parsed.success) return 'invalid';
  const cmd = parsed.data;
  let status: RecordPageStatus;
  if (cmd.action === 'return' || (cmd.action === 'save' && !hasCustomImages(cmd.layout))) {
    status = await withDb(db => commitRecordPage(db, actor, cmd), override);
  } else {
    const preflight = await withDb(async db => {
      const role = await layoutStaff(db, actor);
      if (!role) return { kind: 'done' as const, status: 'forbidden' as const };
      const [current] = await db.select().from(catalogEvents).where(pageFilter(cmd.page))
        .orderBy(desc(catalogEvents.sequence)).limit(1);
      const checked = validatePageTransition(role, actor, cmd, current);
      if (!checked.ok) return { kind: 'done' as const, status: checked.status };
      if (!hasCustomImages(checked.value)) {
        return { kind: 'done' as const, status: await commitRecordPage(db, actor, cmd) };
      }
      return { kind: 'checkMedia' as const, value: checked.value };
    }, override);
    if (preflight.kind === 'done') {
      status = preflight.status;
    } else {
      const { imagesAvailable } = await import('./page-media');
      status = await imagesAvailable(preflight.value)
        ? await withDb(db => commitRecordPage(db, actor, cmd), override)
        : 'mediaMissing';
    }
  }
  if (status === 'saved' && cmd.action === 'publish' && !override) {
    await deletePublicKvKey(pageLayoutKvKey(cmd.page));
  }
  return status;
}
