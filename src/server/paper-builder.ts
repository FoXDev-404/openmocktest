import 'server-only';
import { createHash } from 'node:crypto';
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client';
import { catalogEvents, chapters, exams, examSections, mockTests, mockTestQuestions, questions } from '@/db/schema';
import { paperStats, savePaper, type PaperDraft, type PickerFilter } from '@/lib/paper-builder';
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
      date: catalogEvents.createdAt,
    }).from(catalogEvents).where(sql`content->>'kind'='paper'`)
      .orderBy(catalogEvents.targetId, desc(catalogEvents.sequence));
    const ids = new Set(latest.map(item => item.id));
    const published = new Set(live.filter(item => item.published).map(item => item.id));
    return [
      ...latest.sort((a, b) => b.date.getTime() - a.date.getTime()).map(row => ({ ...row, published: published.has(row.id) })),
      ...live.filter(item => !ids.has(item.id)).map(row => ({ ...row, sequence: 0 })),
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

async function lookup(db: Reader, id: string) {
  const [event] = await db.select().from(catalogEvents).where(eq(catalogEvents.targetId, id))
    .orderBy(desc(catalogEvents.sequence)).limit(1);
  const [live] = await db.select().from(mockTests).where(eq(mockTests.id, id));
  const links = live ? await db.select().from(mockTestQuestions).where(eq(mockTestQuestions.testId, id))
    .orderBy(asc(mockTestQuestions.position)) : [];
  const baseline = live ? createHash('sha256').update(JSON.stringify([live, links])).digest('hex') : '';
  return { event, live, links, baseline };
}

async function selected(db: Reader, paper: PaperDraft) {
  const sections = await db.select().from(examSections).where(eq(examSections.examId, paper.examId))
    .orderBy(asc(examSections.sortOrder), asc(examSections.id));
  const codes = new Map(sections.map(row => [row.id, row.code]));
  const ids = paper.sections.flatMap(group => group.ids);
  const rows = ids.length ? await db.select(safe).from(questions)
    .leftJoin(chapters, eq(questions.chapterId, chapters.id))
    .where(and(inArray(questions.id, ids), eq(questions.status, 'published'))) : [];
  const bank = new Map(rows.map(row => [row.id, row]));
  const items = paper.sections.flatMap(group => group.ids.flatMap(id => {
    const row = bank.get(id);
    return row ? [{ ...row, sectionCode: codes.get(group.sectionId) ?? '' }] : [];
  }));
  return { sections, items, stats: paperStats(paper, sections, new Map(items.map(row => [row.id, row]))) };
}

export async function loadPaperDraft(actor: string, id: string, override?: DbClient) {
  return withDb(async db => {
    if (!await member(db, actor)) return null;
    const { event, live, links, baseline } = await lookup(db, id);
    let paper: PaperDraft;
    if (event?.content.kind === 'paper') paper = event.content;
    else if (live && !event) {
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
    const { items } = await selected(db, paper);
    return { paper, expected: event?.id ?? null, sequence: event?.sequence ?? 0, baseline, items,
      existing: !!live, stale: !!event && event.baseline !== baseline };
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
        (current.event && (current.event.content.kind !== 'paper' || current.event.baseline !== baseline))) {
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
    const { sections, items, stats } = await selected(tx, paper);
    if (paper.sections.some(group => !sections.some(section => section.id === group.sectionId)) ||
        stats.issues.includes('missing') || stats.issues.includes('subject')) return { status: 'invalid' } as const;
    const [saved] = await tx.insert(catalogEvents).values({
      targetId: paper.id, sequence: (current.event?.sequence ?? 0) + 1, actorId: actor, authorId: actor,
      action: 'save', baseline, content: paper,
    }).returning({ id: catalogEvents.id, sequence: catalogEvents.sequence });
    if (!saved) throw new Error('Missing draft event');
    return { status: 'saved', expected: saved.id, sequence: saved.sequence, items } as const;
  }), override);
}
