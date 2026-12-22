import 'server-only';
import { createHash } from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import type { DbClient } from '@/db/client';
import { catalogBuilds, catalogEvents, chapters, exams, examSections, mockTests, mockTestQuestions, questions, staffMembers } from '@/db/schema';
import { allowedCatalogActions, type CatalogCommand, type CatalogEntry, type CatalogEvent, type CatalogRole, type CatalogStatus } from '@/lib/catalog-admin';
import { withDb } from './http';
import { verifiedGoogle } from './staff';

type Tx = Parameters<Parameters<DbClient['transaction']>[0]>[0];
const fingerprint = (entry?: CatalogEntry) => entry
  ? createHash('sha256').update(JSON.stringify(entry)).digest('hex') : '';

async function liveEntries(db: Pick<DbClient, 'select'>): Promise<CatalogEntry[]> {
  const examRows = await db.select().from(exams).orderBy(exams.sortOrder, exams.nameEn);
  const sections = await db.select().from(examSections).orderBy(examSections.sortOrder, examSections.code);
  const chapterRows = await db.select().from(chapters).orderBy(chapters.sortOrder, chapters.nameEn);
  return [
    ...examRows.map(row => ({ kind: 'exam' as const, ...row })),
    ...sections.map(row => ({ kind: 'section' as const, ...row })),
    ...chapterRows.map(row => ({ kind: 'chapter' as const, ...row })),
  ];
}

function workspaceItem(role: CatalogRole, actor: string, live?: CatalogEntry, event?: CatalogEvent) {
  const pending = event && event.action !== 'publish' && event.action !== 'direct';
  return {
    live, event, baseline: fingerprint(live),
    entry: pending && event.content.kind !== 'question' && event.content.kind !== 'paper' && event.content.kind !== 'page' && event.content.kind !== 'quiz' && event.content.kind !== 'typing' ? event.content : live,
    allowed: allowedCatalogActions(role, actor, event),
  };
}

export async function readCatalogAdmin(role: CatalogRole, actor: string, dbOverride?: DbClient) {
  if (role === 'content_editor') return null;
  return withDb(async db => {
    const rows = await liveEntries(db);
    const latest = await db.selectDistinctOn([catalogEvents.targetId]).from(catalogEvents)
      .where(sql`${catalogEvents.content}->>'kind' in ('exam','section','chapter')`)
      .orderBy(catalogEvents.targetId, desc(catalogEvents.sequence));
    const events = new Map(latest.map(event => [event.targetId, event]));
    const builds = await db.select().from(catalogBuilds).orderBy(desc(catalogBuilds.updatedAt)).limit(1);
    const items = rows.map(row => {
      const event = events.get(row.id);
      events.delete(row.id);
      return workspaceItem(role, actor, row, event);
    });
    for (const event of events.values()) items.push(workspaceItem(role, actor, undefined, event));
    return { items, build: builds[0]?.state, editable: allowedCatalogActions(role, actor).includes('save') };
  }, dbOverride);
}
export type CatalogWorkspace = NonNullable<Awaited<ReturnType<typeof readCatalogAdmin>>>;

function validTarget(content: CatalogEntry, live: CatalogEntry | undefined, rows: CatalogEntry[]) {
  if (live && live.kind !== content.kind) return false;
  if (content.kind === 'section') {
    if (!rows.some(row => row.kind === 'exam' && row.id === content.examId)) return false;
    if (live?.kind === 'section' && (live.examId !== content.examId || live.code !== content.code ||
        live.subjectKey !== content.subjectKey)) return false;
    return !rows.some(row => row.kind === 'section' && row.examId === content.examId &&
      row.code === content.code && row.id !== content.id);
  }
  if (live && live.kind !== 'section' && live.slug !== content.slug) return false;
  if (content.kind === 'chapter' && live?.kind === 'chapter' && live.subjectKey !== content.subjectKey) return false;
  return !rows.some(row => row.kind === content.kind && row.slug === content.slug && row.id !== content.id);
}

async function publish(tx: Tx, content: CatalogEntry) {
  const { kind } = content;
  if (kind === 'exam') {
    const { id, slug, nameEn, nameHi, sortOrder, groupName, defaultDurationSec, defaultMarksCorrect, defaultMarksWrong, isActive } = content;
    const exam = { id, slug, nameEn, nameHi, sortOrder, groupName, defaultDurationSec, defaultMarksCorrect, defaultMarksWrong, isActive };
    await tx.insert(exams).values(exam).onConflictDoUpdate({ target: exams.id, set: exam });
  } else if (kind === 'section') {
    const { id, examId, code, nameEn, nameHi, sortOrder, subjectKey, questionCount, topicsEn, topicsHi } = content;
    const section = { id, examId, code, nameEn, nameHi, sortOrder, subjectKey, questionCount, topicsEn, topicsHi };
    await tx.insert(examSections).values(section).onConflictDoUpdate({ target: examSections.id, set: section });
  } else {
    const { id, slug, nameEn, nameHi, sortOrder, subjectKey } = content;
    const chapter = { id, slug, nameEn, nameHi, sortOrder, subjectKey };
    await tx.insert(chapters).values(chapter).onConflictDoUpdate({ target: chapters.id, set: chapter });
  }
  await tx.execute(sql`select public.capture_paper_versions()`);
  const selected = { slug: mockTests.slug };
  const affected = kind === 'chapter'
    ? await tx.selectDistinct(selected).from(mockTests)
      .innerJoin(mockTestQuestions, eq(mockTestQuestions.testId, mockTests.id))
      .innerJoin(questions, eq(questions.id, mockTestQuestions.questionId))
      .where(eq(questions.chapterId, content.id))
    : await tx.select(selected).from(mockTests)
      .where(eq(mockTests.examId, content.kind === 'section' ? content.examId : content.id));
  return affected.map(row => row.slug);
}

type Outcome = { status: CatalogStatus; invalidate?: { papers: string[]; exams: string[] } };
export async function recordCatalogAction(actorId: string, command: CatalogCommand, dbOverride?: DbClient): Promise<Outcome> {
  return withDb(db => db.transaction(async (tx): Promise<Outcome> => {
    const [staff] = await tx.select({ role: staffMembers.role }).from(staffMembers)
      .innerJoin(authUsers, eq(authUsers.id, staffMembers.userId))
      .where(and(eq(staffMembers.userId, actorId), verifiedGoogle)).for('share', { of: staffMembers });
    if (!staff || staff.role === 'content_editor') return { status: 'forbidden' };
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    const [current] = await tx.select().from(catalogEvents).where(eq(catalogEvents.targetId, command.id))
      .orderBy(desc(catalogEvents.sequence)).limit(1);
    if (current?.content.kind === 'question' || current?.content.kind === 'paper' || current?.content.kind === 'page' || current?.content.kind === 'quiz' || current?.content.kind === 'typing') return { status: 'invalid' };
    if ((current?.id ?? null) !== command.expected) return { status: 'conflict' };
    if (!allowedCatalogActions(staff.role, actorId, current).includes(command.action)) return { status: 'forbidden' };
    const content = command.action === 'save' ? command.content : current?.content;
    if (!content || content.id !== command.id || (current && current.content.kind !== content.kind)) {
      return { status: 'invalid' };
    }
    const publishing = command.action === 'publish' || command.action === 'direct';
    // Keep concurrent importers from changing the live baseline during publication.
    if (publishing) await tx.execute(sql`lock table exams, exam_sections, chapters in share row exclusive mode`);
    const rows = await liveEntries(tx);
    const live = rows.find(row => row.id === command.id);
    const baseline = fingerprint(live);
    if (command.baseline !== baseline || (command.action !== 'save' && current?.baseline !== baseline)) {
      return { status: 'conflict' };
    }
    if (!validTarget(content, live, rows)) return { status: 'invalid' };
    const [event] = await tx.insert(catalogEvents).values({
      targetId: command.id, sequence: (current?.sequence ?? 0) + 1,
      actorId, authorId: command.action === 'save' ? actorId : current?.authorId ?? actorId,
      reason: command.action === 'return' ? command.reason : null, action: command.action, baseline, content,
    }).returning({ id: catalogEvents.id });
    if (!publishing) return { status: 'saved' };
    if (!event) throw new Error('Missing catalog publication');
    const papers = await publish(tx, content);
    await tx.insert(catalogBuilds).values({ eventId: event.id });
    const slugs = rows.flatMap(row => row.kind === 'exam' ? [row.slug] : []);
    if (content.kind === 'exam') slugs.push(content.slug);
    return { status: 'saved', invalidate: { papers, exams: [...new Set(slugs)] } };
  }), dbOverride);
}
