import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client';
import { catalogEvents, typingPassages } from '@/db/schema';
import { pageActions } from '@/lib/page-builder';
import { passageCommand, passageFields, passageLanguage } from '@/lib/typing-editor';
import type { Lang } from '@/types/domain';
import { withDb } from './http';
import { layoutStaff } from './page-builder';

const filter = (lang: Lang) => sql`${catalogEvents.content}->>'kind' = 'typing' and ${catalogEvents.content}->>'lang' = ${lang}`;

export async function livePassage(db: DbClient, lang: Lang) {
  const fields = { id: typingPassages.id, text: typingPassages.text, difficulty: typingPassages.difficulty };
  // Only publication events create public rows. Older IDs remain valid for tests in progress.
  const [published] = await db.select(fields).from(catalogEvents)
    .innerJoin(typingPassages, eq(typingPassages.id, catalogEvents.id))
    .where(and(filter(lang), eq(catalogEvents.action, 'publish'), eq(typingPassages.lang, lang)))
    .orderBy(desc(catalogEvents.sequence)).limit(1);
  if (published) return published;
  const [legacy] = await db.select(fields).from(typingPassages)
    .where(and(eq(typingPassages.lang, lang), sql`length(trim(${typingPassages.text})) > 0 and length(${typingPassages.text}) <= 2000`))
    .orderBy(asc(typingPassages.difficulty), asc(typingPassages.id)).limit(1);
  return legacy ?? null;
}

export async function passageWorkspace(actor: string, input: unknown, override?: DbClient) {
  const parsed = passageLanguage.safeParse(input);
  if (!parsed.success) return null;
  const lang = parsed.data;
  return withDb(async db => {
    const role = await layoutStaff(db, actor);
    if (!role) return null;
    const rows = await db.select().from(catalogEvents).where(filter(lang)).orderBy(desc(catalogEvents.sequence)).limit(30);
    const history = rows.flatMap(row => row.content.kind === 'typing' ? [{
      id: row.id, sequence: row.sequence, action: row.action, reason: row.reason,
      passage: row.content.passage, at: row.createdAt.toISOString(),
    }] : []);
    return { lang, history, live: await livePassage(db, lang), allowed: pageActions(role, actor, rows[0]) };
  }, override);
}

export async function changePassage(actor: string, input: unknown, override?: DbClient) {
  const parsed = passageCommand.safeParse(input);
  if (!parsed.success) return 'invalid' as const;
  const cmd = parsed.data;
  return withDb(db => db.transaction(async tx => {
    const role = await layoutStaff(tx, actor);
    if (!role) return 'forbidden' as const;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    const [current] = await tx.select().from(catalogEvents).where(filter(cmd.lang))
      .orderBy(desc(catalogEvents.sequence)).limit(1);
    if ((current?.id ?? null) !== cmd.expected) return 'conflict' as const;
    if (!pageActions(role, actor, current).includes(cmd.action)) return 'forbidden' as const;
    const value = passageFields.safeParse(cmd.action === 'save' ? cmd.passage :
      current?.content.kind === 'typing' ? current.content.passage : null);
    if (!value.success) return 'invalid' as const;
    const id = randomUUID();
    await tx.insert(catalogEvents).values({
      id, targetId: current?.targetId ?? randomUUID(), sequence: (current?.sequence ?? 0) + 1,
      action: cmd.action, actorId: actor, authorId: cmd.action === 'save' ? actor : current?.authorId ?? actor,
      content: { kind: 'typing', lang: cmd.lang, passage: value.data }, baseline: '',
      reason: cmd.action === 'return' ? cmd.reason : null,
    });
    if (cmd.action === 'publish') await tx.insert(typingPassages).values({ id, lang: cmd.lang, ...value.data });
    return cmd.action === 'publish' ? 'published' as const : 'saved' as const;
  }), override);
}
