import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import type { DbClient } from '@/db/client';
import { catalogBuilds, catalogEvents, chapters, exams, mockTestQuestions, mockTests, questions, staffMembers } from '@/db/schema';
import { allowedCatalogActions, type CatalogStatus } from '@/lib/catalog-admin';
import type { BankCommand, BankFilter, BankQuestion, QuestionContent } from '@/lib/question-bank';
import { withDb } from './http';
import { verifiedGoogle } from './staff';

type Tx = Parameters<Parameters<DbClient['transaction']>[0]>[0];
type Reader = Pick<DbClient, 'select' | 'execute'>;

export async function member(db: Reader, actor: string) {
  const [staff] = await db.select({ role: staffMembers.role }).from(staffMembers)
    .innerJoin(authUsers, eq(staffMembers.userId, authUsers.id))
    .where(and(eq(staffMembers.userId, actor), verifiedGoogle)).for('share', { of: staffMembers });
  return staff?.role === 'content_editor' ? undefined : staff?.role;
}

export async function searchBank(actor: string, filter: BankFilter, override?: DbClient) {
  return withDb(async db => {
    if (!await member(db, actor)) return null;
    const rows = await db.execute<{
      id: string; external: string; chapter: string | null; title: string; state: Exclude<BankFilter['state'], 'all'>;
    }>(sql`
      with latest as (
        select distinct on (target_id) target_id, action, content->'question' as item, created_at
        from catalog_events where content->>'kind' = 'question' order by target_id, sequence desc
      ), bank as (
        select coalesce(q.id, l.target_id) as id, coalesce(q.external_id, l.item->>'external_id') as external,
          coalesce(l.item->>'chapter_slug', c.slug) as chapter,
          coalesce(l.item#>>'{text,en}', q.text_en, '') as en, coalesce(l.item#>>'{text,hi}', q.text_hi, '') as hi,
          case when l.action in ('publish','direct') then 'published'
               when l.action is not null then l.action when q.status='draft' then 'save' else 'published' end as state,
          coalesce(l.created_at, q.updated_at) as changed
        from questions q full join latest l on q.id=l.target_id left join chapters c on c.id=q.chapter_id
      )
      select id, external, chapter, left(coalesce(nullif(en,''),hi),160) as title, state from bank
      where (${filter.chapter} = '' or chapter = ${filter.chapter})
        and (${filter.state} = 'all' or state = ${filter.state})
        and strpos(lower(external || ' ' || en || ' ' || hi), lower(${filter.query})) > 0
      order by changed desc, id limit 13 offset ${filter.page * 12}
    `);
    return { rows: Array.from(rows.slice(0, 12)), more: rows.length > 12 };
  }, override);
}

async function lookup(db: Reader, id: string) {
  const [live] = await db.select({ row: questions, chapter: chapters.slug }).from(questions)
    .leftJoin(chapters, eq(questions.chapterId, chapters.id)).where(eq(questions.id, id));
  const [event] = await db.select().from(catalogEvents).where(eq(catalogEvents.targetId, id))
    .orderBy(desc(catalogEvents.sequence)).limit(1);
  const baseline = live ? createHash('sha256').update(JSON.stringify(live)).digest('hex') : '';
  return { live, event, baseline };
}

function fromLive({ row: q, chapter }: NonNullable<Awaited<ReturnType<typeof lookup>>['live']>) {
  return {
    external_id: q.externalId, chapter_slug: chapter ?? '', text: { en: q.textEn, hi: q.textHi },
    options: { en: q.optionsEn, hi: q.optionsHi }, explanation: { en: q.explanationEn, hi: q.explanationHi },
    passage: { en: q.passageEn, hi: q.passageHi }, correct_index: q.correctIndex,
    image_url: q.imageUrl, difficulty: q.difficulty, part_d_variant: q.partDVariant, links: q.linksJson,
    source: q.sourceExam || q.sourceDate || q.sourceShift ? { exam: q.sourceExam, date: q.sourceDate, shift: q.sourceShift } : null,
  };
}

function correctionActions(role: Parameters<typeof allowedCatalogActions>[0], actor: string, event: Awaited<ReturnType<typeof lookup>>['event']) {
  const actions = allowedCatalogActions(role, actor, event);
  const link = event?.content.kind === 'question' ? event.content : null;
  if (!link?.reportId) return actions;
  return actions.filter(action => action !== 'direct' && !(action === 'submit' && link.needsEdit));
}

export async function questionDetail(actor: string, id: string, override?: DbClient) {
  return withDb(async db => {
    const role = await member(db, actor);
    if (!role) return null;
    const { live, event, baseline } = await lookup(db, id);
    if (event && event.content.kind !== 'question') return null;
    const original = live ? fromLive(live) : null;
    const question = event?.content.kind === 'question' && !['publish','direct'].includes(event.action)
      ? event.content.question : original;
    if (!question) return null;
    const history = await db.select({ action: catalogEvents.action, reason: catalogEvents.reason,
      createdAt: catalogEvents.createdAt, sequence: catalogEvents.sequence })
      .from(catalogEvents).where(eq(catalogEvents.targetId, id)).orderBy(desc(catalogEvents.sequence)).limit(15);
    const papers = await db.select({ slug: mockTests.slug }).from(mockTestQuestions)
      .innerJoin(mockTests, eq(mockTests.id, mockTestQuestions.testId)).where(eq(mockTestQuestions.questionId, id));
    return { id, question, original, history, baseline, needsEdit: event?.content.kind === 'question' && !!event.content.needsEdit, expected: event?.id ?? null,
      papers: papers.map(row => row.slug), allowed: correctionActions(role, actor, event) };
  }, override);
}

type Outcome = { status: CatalogStatus | 'duplicate' | 'chapter' | 'linked'; invalidate?: { exams: string[]; papers: string[] } };

async function lock(tx: Tx) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
}

async function duplicate(tx: Tx, ids: string[], except?: string) {
  const [match] = await tx.execute(sql`
    select 1 from questions where external_id in ${ids} and id is distinct from ${except ?? null}::uuid
    union all select 1 from catalog_events where content->>'kind' = 'question'
      and content#>>'{question,external_id}' in ${ids} and target_id is distinct from ${except ?? null}::uuid limit 1
  `);
  return Boolean(match);
}

export async function importBank(actor: string, rows: BankQuestion[], preview: boolean, override?: DbClient): Promise<Outcome> {
  return withDb(db => db.transaction(async tx => {
    const role = await member(tx, actor);
    if (role !== 'question_manager' && role !== 'super_admin') return { status: 'forbidden' } as const;
    await lock(tx);
    const ids = rows.map(q => q.external_id);
    if (!ids.length || new Set(ids).size !== ids.length || await duplicate(tx, ids)) return { status: 'duplicate' } as const;
    const slugs = [...new Set(rows.map(q => q.chapter_slug))];
    const known = await tx.select({ slug: chapters.slug, subject: chapters.subjectKey })
      .from(chapters).where(inArray(chapters.slug, slugs));
    const hindi = new Set(known.filter(row => row.subject === 'hindi').map(row => row.slug));
    if (known.length !== slugs.length || rows.some(q => hindi.has(q.chapter_slug) && !q.text.hi)) {
      return { status: 'chapter' } as const;
    }
    if (!preview) {
      await tx.insert(catalogEvents).values(rows.map(question => {
        const id = randomUUID();
        return { targetId: id, action: 'save' as const, sequence: 1, authorId: actor, actorId: actor,
          baseline: '', content: { kind: 'question' as const, id, question } };
      }));
    }
    return { status: 'saved' } as const;
  }), override);
}

export async function recordQuestion(actor: string, cmd: BankCommand, override?: DbClient): Promise<Outcome> {
  return withDb(db => db.transaction(async (tx): Promise<Outcome> => {
    const role = await member(tx, actor);
    if (!role) return { status: 'forbidden' };
    await lock(tx);
    const publish = cmd.action === 'direct' || cmd.action === 'publish';
    if (publish) await tx.execute(sql`lock table questions, mock_test_questions in share row exclusive mode`);
    const { event, live, baseline } = await lookup(tx, cmd.id);
    if (live && (await tx.execute(sql`select 1 from daily_quizzes where ${cmd.id}::uuid = any(question_ids) limit 1`)).length) {
      return { status: 'linked' };
    }
    if (event && event.content.kind !== 'question') return { status: 'invalid' };
    if ((event?.id ?? null) !== cmd.expected || baseline !== cmd.baseline ||
        (cmd.action !== 'save' && event?.baseline !== baseline)) return { status: 'conflict' };
    if (!correctionActions(role, actor, event).includes(cmd.action)) return { status: 'forbidden' };
    const previous = event?.content.kind === 'question' ? event.content.question : undefined;
    const q = cmd.action === 'save' ? cmd.question : previous;
    if (!q) return { status: 'invalid' };
    const external = live?.row.externalId ?? previous?.external_id;
    if (external && external !== q.external_id) return { status: 'invalid' };
    if (await duplicate(tx, [q.external_id], cmd.id)) return { status: 'duplicate' };
    const [chapter] = await tx.select().from(chapters).where(eq(chapters.slug, q.chapter_slug));
    if (!chapter || (chapter.subjectKey === 'hindi' && !q.text.hi)) return { status: 'chapter' };
    const affected = await tx.select({ exam: exams.slug, paper: mockTests.slug }).from(mockTestQuestions)
      .innerJoin(mockTests, eq(mockTests.id, mockTestQuestions.testId))
      .innerJoin(exams, eq(exams.id, mockTests.examId)).where(eq(mockTestQuestions.questionId, cmd.id));
    if (live && affected.length && (live.row.partDVariant !== (q.part_d_variant ?? null) ||
        (live.row.textEn && !q.text.en) || (live.row.textHi && !q.text.hi))) return { status: 'linked' };
    const reportId = event?.content.kind === 'question' && event.action !== 'publish' ? event.content.reportId : undefined;
    const content: QuestionContent = { kind: 'question', id: cmd.id, question: q, ...(reportId ? { reportId } : {}) };
    const [saved] = await tx.insert(catalogEvents).values({
      targetId: cmd.id, actorId: actor, action: cmd.action, sequence: (event?.sequence ?? 0) + 1,
      authorId: cmd.action === 'save' ? actor : event?.authorId ?? actor, baseline, content,
      reason: cmd.action === 'return' ? cmd.reason : null,
    }).returning({ id: catalogEvents.id });
    if (!publish) return { status: 'saved' };
    if (!saved) throw new Error('Missing question event');
    const values = {
      chapterId: chapter.id, textEn: q.text.en ?? null, textHi: q.text.hi ?? null,
      optionsEn: q.options.en ?? null, optionsHi: q.options.hi ?? null, correctIndex: q.correct_index,
      passageEn: q.passage?.en ?? null, passageHi: q.passage?.hi ?? null,
      explanationEn: q.explanation?.en ?? null, explanationHi: q.explanation?.hi ?? null,
      partDVariant: q.part_d_variant ?? null, difficulty: q.difficulty ?? null,
      imageUrl: q.image_url ?? null, sourceExam: q.source?.exam ?? null,
      linksJson: q.links?.short || q.links?.doubt ? {
        ...(q.links.short && { short: q.links.short }),
        ...(q.links.doubt && { doubt: q.links.doubt }),
      } : null,
      sourceDate: q.source?.date ?? null, sourceShift: q.source?.shift ?? null,
      status: 'published' as const, updatedAt: new Date(),
    };
    await tx.insert(questions).values({ ...values, id: cmd.id, externalId: q.external_id })
      .onConflictDoUpdate({ target: questions.id, set: values });
    if (!affected.length) return { status: 'saved' };
    await tx.execute(sql`select public.capture_paper_versions()`);
    await tx.insert(catalogBuilds).values({ eventId: saved.id });
    return { status: 'saved', invalidate: { exams: [...new Set(affected.map(row => row.exam))],
      papers: affected.map(row => row.paper) } };
  }), override);
}
