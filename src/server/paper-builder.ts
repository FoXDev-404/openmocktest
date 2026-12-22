import 'server-only';
import { createHash } from 'node:crypto';
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client';
import { catalogBuilds, catalogEvents, chapters, exams, examSections, mockTests, mockTestQuestions, paperVersions, questions } from '@/db/schema';
import { allowedCatalogActions, type CatalogEvent, type CatalogRole, type CatalogStatus } from '@/lib/catalog-admin';
import { paperReview, paperDraft, type ImportedShift, type PaperAction, paperStats, savePaper, type PaperDraft, type PickerFilter } from '@/lib/paper-builder';
import { withDb } from './http';
import { member } from './question-bank';

type Reader = Pick<DbClient, 'select' | 'execute'>;
const safe = {
  id: questions.id, externalId: questions.externalId, textEn: questions.textEn, textHi: questions.textHi,
  optionsEn: questions.optionsEn, optionsHi: questions.optionsHi, imageUrl: questions.imageUrl,
  passageEn: questions.passageEn, passageHi: questions.passageHi, partDVariant: questions.partDVariant,
  chapter: chapters.slug, subject: chapters.subjectKey,
};

export async function listPapers(actor: string, override?: DbClient) {
  return withDb(async db => {
    if (!await member(db, actor)) return null;
    const live = await db.select({ id: mockTests.id, slug: mockTests.slug, examId: mockTests.examId,
      titleEn: mockTests.titleEn, titleHi: mockTests.titleHi, paperKind: mockTests.kind,
      published: mockTests.isPublished }).from(mockTests).orderBy(desc(mockTests.publishedAt), mockTests.slug);
    const latest = await db.selectDistinctOn([catalogEvents.targetId], {
      id: catalogEvents.targetId, slug: sql<string>`content->>'slug'`, examId: sql<string>`content->>'examId'`,
      titleEn: sql<string>`content->>'titleEn'`, titleHi: sql<string>`content->>'titleHi'`,
      paperKind: sql<PaperDraft['paperKind']>`content->>'paperKind'`, sequence: catalogEvents.sequence,
      date: catalogEvents.createdAt, action: catalogEvents.action,
      withdrawal: sql<boolean>`coalesce((content->>'withdrawal')::boolean, false)`,
    }).from(catalogEvents).where(sql`content->>'kind'='paper'`)
      .orderBy(catalogEvents.targetId, desc(catalogEvents.sequence));
    const ids = new Set(latest.map(item => item.id));
    const published = new Set(live.filter(item => item.published).map(item => item.id));
    return [
      ...latest.sort((a, b) => b.date.getTime() - a.date.getTime()).map(row => ({ ...row, published: published.has(row.id) })),
      ...live.filter(item => !ids.has(item.id)).map(row => ({ ...row, sequence: 0, action: null, withdrawal: false })),
    ];
  }, override);
}

export async function pickQuestions(actor: string, filter: PickerFilter, override?: DbClient) {
  return withDb(async db => {
    if (!await member(db, actor)) return null;
    const [section] = await db.select().from(examSections).where(eq(examSections.id, filter.sectionId));
    if (!section) return null;
    const query = '%' + filter.query.replace(/[\\%_]/g, '\\$&') + '%';
    const rows = await db.select(safe).from(questions).leftJoin(chapters, eq(questions.chapterId, chapters.id))
      .where(and(
        eq(questions.status, 'published'),
        or(eq(chapters.subjectKey, section.subjectKey), isNull(questions.chapterId),
          section.code === 'D' ? isNotNull(questions.partDVariant) : undefined),
        section.code !== 'D' || filter.language ? isNull(questions.partDVariant) : undefined,
        filter.chapter ? eq(chapters.slug, filter.chapter) : undefined,
        filter.language === 'en' ? isNotNull(questions.textEn) : filter.language === 'hi' ? isNotNull(questions.textHi) : undefined,
        filter.query ? or(ilike(questions.textEn, query), ilike(questions.textHi, query), ilike(questions.externalId, query)) : undefined,
      )).orderBy(asc(questions.externalId)).limit(11).offset(filter.page * 10);
    return { more: rows.length > 10, rows: rows.slice(0, 10).map(row => ({ ...row, sectionCode: section.code })) };
  }, override);
}

function released(event?: Pick<CatalogEvent, 'action'>) {
  return event?.action === 'publish' || event?.action === 'direct';
}

function actions(role: CatalogRole, actor: string, event: Pick<CatalogEvent, 'action' | 'authorId'> | undefined,
  published: boolean, withdrawal = false) {
  const allowed: PaperAction[] = allowedCatalogActions(role, actor, event).filter(
    (action): action is Exclude<typeof action, 'save'> => action !== 'save' && !(withdrawal && action === 'direct'));
  if (published && (!event || released(event) || (withdrawal && event.action === 'return')) &&
      (role === 'super_admin' || role === 'question_manager')) allowed.push('withdraw');
  return allowed;
}

async function lookup(db: Reader, id: string) {
  const [event] = await db.select().from(catalogEvents).where(eq(catalogEvents.targetId, id))
    .orderBy(desc(catalogEvents.sequence)).limit(1);
  const [live] = await db.select().from(mockTests).where(eq(mockTests.id, id));
  const links = live ? await db.select().from(mockTestQuestions).where(eq(mockTestQuestions.testId, id))
    .orderBy(asc(mockTestQuestions.position)) : [];
  const baseline = live ? createHash('sha256').update(JSON.stringify([live, links])).digest('hex') : '';
  return { event, live, links, baseline };
}

// Read the last importer-created revision even after a withdrawal or an editor release.
// Project only the fields needed to validate membership, never the grading snapshot.
async function importedShift(db: Reader, paper: PaperDraft, examSlug?: string): Promise<ImportedShift | null> {
  if (paper.paperKind !== 'pyq_shift' || (examSlug !== 'ssc-cgl' && examSlug !== 'ssc-gd')) return null;
  const snapshot = paperVersions.snapshot;
  const [row] = await db.select({
    language: sql<string>`${snapshot} #>> '{metadata,language}'`,
    sourceLabel: sql<string | null>`${snapshot} #>> '{metadata,sourceLabel}'`,
    total: sql<number>`(${snapshot} #>> '{metadata,totalQuestions}')::integer`,
    questions: sql<ImportedShift['questions']>`(select jsonb_agg(jsonb_build_object(
      'id', q->>'id', 'sectionCode', q->>'sectionCode', 'chapterSlug', q->>'chapterSlug') order by ord)
      from jsonb_array_elements(${snapshot}->'questions') with ordinality as rows(q, ord))`,
  }).from(paperVersions).where(and(eq(paperVersions.testId, paper.id),
    sql`${snapshot}->>'editorManaged' = 'false'`,
    sql`${snapshot} #>> '{metadata,kind}' = 'pyq_shift'`,
    sql`${snapshot} #>> '{metadata,examSlug}' = ${examSlug}`))
    .orderBy(desc(paperVersions.revision)).limit(1);
  if (!row?.sourceLabel || (row.language !== 'en' && row.language !== 'hi') ||
      !row.questions?.length || row.total !== row.questions.length) return null;
  return { language: row.language, sourceLabel: row.sourceLabel, questions: row.questions };
}

async function selected(db: Reader, paper: PaperDraft) {
  const sections = await db.select().from(examSections).where(eq(examSections.examId, paper.examId))
    .orderBy(asc(examSections.sortOrder), asc(examSections.id));
  const codes = new Map(sections.map(row => [row.id, row.code]));
  const ids = paper.sections.flatMap(group => group.ids);
  const rows = ids.length ? await db.select({ ...safe, revision: sql<string>`to_jsonb(questions)::text` }).from(questions)
    .leftJoin(chapters, eq(questions.chapterId, chapters.id))
    .where(and(inArray(questions.id, ids), eq(questions.status, 'published'))) : [];
  const [exam] = await db.select().from(exams).where(eq(exams.id, paper.examId));
  const source = await importedShift(db, paper, exam?.slug);
  const digest = createHash('sha256').update(JSON.stringify([exam, sections]));
  if (source) digest.update(JSON.stringify(source));
  const bank = new Map(rows.map(({ revision, ...row }) => [row.id, { revision, row }]));
  for (const id of ids) digest.update(bank.get(id)?.revision ?? 'missing');
  const stamp = digest.digest('hex');
  const items = paper.sections.flatMap(group => group.ids.flatMap(id => {
    const row = bank.get(id)?.row;
    return row ? [{ ...row, sectionCode: codes.get(group.sectionId) ?? '' }] : [];
  }));
  return { sections, items, stamp, exam, source, stats: paperStats(paper, sections, new Map(items.map(row => [row.id, row])), source) };
}

async function documentFor(db: Reader, id: string, actor: string, role: CatalogRole, fromLive = false) {
  const { event, live, links, baseline } = await lookup(db, id);
  if (event && event.content.kind !== 'paper') return null;
  const content = event?.content.kind === 'paper' ? event.content : undefined;
  let paper: PaperDraft;
  if (content && !released(event) && !fromLive) {
    const draft = { ...content };
    delete draft.reviewStamp;
    delete draft.withdrawal;
    paper = draft;
  } else if (live) {
    const sections = await db.select().from(examSections).where(eq(examSections.examId, live.examId))
      .orderBy(asc(examSections.sortOrder), asc(examSections.id));
    const order = [...new Set([...links.map(row => row.sectionId), ...sections.map(row => row.id)])];
    paper = {
      kind: 'paper', id, examId: live.examId, paperKind: live.kind, slug: live.slug, setSlug: live.setSlug,
      titleEn: live.titleEn, titleHi: live.titleHi, sourceLabel: live.sourceLabel ?? '',
      durationSec: live.durationSec, language: live.language, marksCorrect: live.marksCorrect, marksWrong: live.marksWrong,
      sections: order.map(sectionId => ({ sectionId, ids: links.filter(row => row.sectionId === sectionId).map(row => row.questionId) })),
    };
  } else return null;
  const { items, stamp, exam, stats, sections, source } = await selected(db, paper);
  const stale = !!event && !released(event) && event.baseline !== baseline;
  const changed = !released(event) && !!content?.reviewStamp && content.reviewStamp !== stamp;
  const doc = { paper, source, expected: event?.id ?? null, sequence: event?.sequence ?? 0, baseline, items, stamp,
    existing: !!live, published: !!live?.isPublished, stale, changed, withdrawal: !!content?.withdrawal,
    state: event?.action ?? null, reason: event?.reason ?? null, allowed: actions(role, actor, event, !!live?.isPublished, !!content?.withdrawal) };
  return { doc, event, live, exam, stats, sections };
}

export async function loadPaperDraft(actor: string, id: string, override?: DbClient) {
  return withDb(async db => {
    const role = await member(db, actor);
    if (!role) return null;
    return (await documentFor(db, id, actor, role))?.doc ?? null;
  }, override);
}

export async function storePaperDraft(actor: string, input: unknown, override?: DbClient) {
  const parsed = savePaper.safeParse(input);
  if (!parsed.success) return { status: 'invalid' } as const;
  const { paper, expected, baseline } = parsed.data;
  return withDb(db => db.transaction(async tx => {
    const role = await member(tx, actor);
    if (role !== 'question_manager' && role !== 'super_admin') return { status: 'forbidden' } as const;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    const current = await lookup(tx, paper.id);
    if ((current.event?.id ?? null) !== expected || baseline !== current.baseline ||
        (current.event && (current.event.content.kind !== 'paper' || (!released(current.event) && current.event.baseline !== baseline)))) {
      return { status: 'conflict' } as const;
    }
    const { live } = current;
    if (live && (live.examId !== paper.examId || live.kind !== paper.paperKind ||
        live.slug !== paper.slug || live.setSlug !== paper.setSlug)) return { status: 'invalid' } as const;
    const [exam] = await tx.select().from(exams).where(eq(exams.id, paper.examId));
    if (!exam) return { status: 'invalid' } as const;
    const [collision] = await tx.execute(sql`
      with drafts as (select distinct on (target_id) target_id, content from catalog_events
        where content->>'kind'='paper' order by target_id, sequence desc)
      select 1 from drafts where target_id <> ${paper.id} and (content->>'slug' = ${paper.slug}
        or (content->>'examId' = ${paper.examId} and content->>'paperKind' = ${paper.paperKind}
        and content->>'setSlug' = ${paper.setSlug}))
      union all select 1 from mock_tests where id <> ${paper.id} and (slug = ${paper.slug}
        or (exam_id = ${paper.examId} and kind = ${paper.paperKind} and set_slug = ${paper.setSlug})) limit 1
    `);
    if (collision) return { status: 'duplicate' } as const;
    const { sections, items, stats, stamp } = await selected(tx, paper);
    if (paper.sections.some(group => !sections.some(section => section.id === group.sectionId)) ||
        stats.issues.includes('missing') || stats.issues.includes('subject')) return { status: 'invalid' } as const;
    const [saved] = await tx.insert(catalogEvents).values({
      targetId: paper.id, sequence: (current.event?.sequence ?? 0) + 1, actorId: actor, authorId: actor,
      action: 'save', baseline, content: paper,
    }).returning({ id: catalogEvents.id, sequence: catalogEvents.sequence });
    if (!saved) throw new Error('Missing draft event');
    return { status: 'saved', expected: saved.id, sequence: saved.sequence, items, stamp, allowed: actions(role, actor, { ...saved, action: 'save', authorId: actor }, false) } as const;
  }), override);
}

type ReviewResult = { status: CatalogStatus | 'duplicate'; invalidate?: { exams: string[]; papers: string[] } };

export async function reviewPaper(actor: string, input: unknown, override?: DbClient): Promise<ReviewResult> {
  const parsed = paperReview.safeParse(input);
  if (!parsed.success) return { status: 'invalid' };
  const cmd = parsed.data;
  return withDb(db => db.transaction<ReviewResult>(async tx => {
    const role = await member(tx, actor);
    if (!role) return { status: 'forbidden' };
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    const release = cmd.action === 'publish' || cmd.action === 'direct';
    if (release) {
      await tx.execute(sql`lock table exams, exam_sections, chapters, mock_tests, questions, mock_test_questions
        in share row exclusive mode`);
    }
    const current = await documentFor(tx, cmd.id, actor, role, cmd.action === 'withdraw');
    if (!current) return { status: 'invalid' };
    const { doc, event, live, exam, stats, sections } = current;
    if (doc.expected !== cmd.expected || doc.baseline !== cmd.baseline || doc.stale) return { status: 'conflict' };
    if (!doc.allowed.includes(cmd.action)) return { status: 'forbidden' };
    if (cmd.action !== 'return' && (doc.stamp !== cmd.stamp || doc.changed)) return { status: 'conflict' };
    const withdrawal = cmd.action === 'withdraw' || (doc.withdrawal && !released(event));
    const paper = doc.paper;
    if (!exam || (withdrawal && !live?.isPublished)) return { status: 'invalid' };
    if (!withdrawal && cmd.action !== 'return') {
      if (!exam.isActive || !paperDraft.safeParse(paper).success || stats.issues.length ||
          paper.sections.some(group => !sections.some(row => row.id === group.sectionId))) return { status: 'invalid' };
      const [collision] = await tx.select({ id: mockTests.id }).from(mockTests).where(and(
        sql`${mockTests.id} <> ${cmd.id}`, or(eq(mockTests.slug, paper.slug), and(eq(mockTests.examId, paper.examId),
          eq(mockTests.kind, paper.paperKind), eq(mockTests.setSlug, paper.setSlug)))));
      if (collision) return { status: 'duplicate' };
    }
    const [saved] = await tx.insert(catalogEvents).values({
      targetId: cmd.id, sequence: doc.sequence + 1, actorId: actor,
      authorId: cmd.action === 'withdraw' ? actor : event?.authorId ?? actor,
      action: cmd.action === 'withdraw' ? 'submit' : cmd.action,
      content: { ...paper, reviewStamp: doc.stamp, ...(withdrawal ? { withdrawal: true as const } : {}) },
      reason: cmd.action === 'return' ? cmd.reason : null, baseline: doc.baseline,
    }).returning({ id: catalogEvents.id });
    if (!release) return { status: 'saved' };
    if (!saved) throw new Error('Missing paper release event');
    if (withdrawal) {
      await tx.update(mockTests).set({ isPublished: false }).where(eq(mockTests.id, cmd.id));
    } else {
      const values = {
        titleEn: paper.titleEn, titleHi: paper.titleHi, language: paper.language, sourceLabel: paper.sourceLabel || null,
        durationSec: paper.durationSec, totalQuestions: stats.total, totalMarks: stats.marks.toFixed(2),
        marksCorrect: paper.marksCorrect, marksWrong: paper.marksWrong, isPublished: true, publishedAt: new Date(),
      };
      if (live) await tx.update(mockTests).set(values).where(eq(mockTests.id, cmd.id));
      else await tx.insert(mockTests).values({ ...values, id: cmd.id, examId: paper.examId, slug: paper.slug,
        kind: paper.paperKind, setSlug: paper.setSlug });
      await tx.delete(mockTestQuestions).where(eq(mockTestQuestions.testId, cmd.id));
      const links = paper.sections.flatMap(group => group.ids.map(questionId =>
        ({ testId: cmd.id, sectionId: group.sectionId, questionId })));
      await tx.insert(mockTestQuestions).values(links.map((link, i) => ({ ...link, position: i + 1 })));
      await tx.execute(sql`select public.capture_paper_versions()`);
    }
    await tx.insert(catalogBuilds).values({ eventId: saved.id });
    return { status: 'saved', invalidate: { exams: [exam.slug], papers: [paper.slug] } };
  }), override);
}
