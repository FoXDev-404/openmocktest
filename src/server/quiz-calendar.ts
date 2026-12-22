import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { between, desc, eq, inArray, sql } from 'drizzle-orm';
import { catalogEvents, dailyQuizzes, questions } from '@/db/schema';
import type { DbClient } from '@/db/client';
import { DAILY_QUIZ_SUBJECTS, addDaysIso, dailyQuizExternalId } from '@/lib/daily-quiz-schedule';
import { batchSize, quizActions, quizCommand, quizMonth, quizQuery, type QuizContent } from '@/lib/quiz-calendar';
import { candidatesSql, quizQuestion, type CandidateRow } from './quiz-candidates';
import { istDateString } from './daily-quiz';
import { member } from './question-bank';
import { withDb } from './http';

const eventDay = sql<string>`${catalogEvents.content}->>'date'`;
const quizKind = sql`${catalogEvents.content}->>'kind' = 'quiz'`;
function preview(row: CandidateRow) {
  // Ranking may change as other dates publish. Only the actual reviewed content matters.
  const digest = createHash('sha256').update(JSON.stringify(quizQuestion(row, row.pair_key))).digest('hex');
  return { key: row.pair_key, digest, subject: row.subject_key, answer: row.correct_index,
    en: { text: row.text_en, options: row.options_en, explanation: row.explanation_en },
    hi: { text: row.text_hi, options: row.options_hi, explanation: row.explanation_hi } };
}
function matches(rows: CandidateRow[], picks: QuizContent['picks']) {
  return DAILY_QUIZ_SUBJECTS.every((subject, i) => {
    const pick = picks[i];
    const row = rows.find(r => r.subject_key === subject && r.pair_key === pick?.key);
    return row && preview(row).digest === pick?.digest;
  });
}

export async function quizWorkspace(actor: string, input: unknown, override?: DbClient) {
  const parsed = quizQuery.safeParse(input);
  if (!parsed.success) return null;
  return withDb(async db => {
    const role = await member(db, actor);
    if (!role) return null;
    const today = istDateString();
    const { date = addDaysIso(today, 1), offset } = parsed.data;
    const month = quizMonth(date);
    const scheduled = await db.select({ date: dailyQuizzes.quizDate, ids: dailyQuizzes.questionIds }).from(dailyQuizzes)
      .where(between(dailyQuizzes.quizDate, month.first, month.last));
    const events = await db.selectDistinctOn([eventDay]).from(catalogEvents)
      .where(sql`${quizKind} and ${eventDay} between ${month.first} and ${month.last}`)
      .orderBy(eventDay, desc(catalogEvents.sequence));
    const current = events.find(e => e.content.kind === 'quiz' && e.content.date === date);
    const published = scheduled.find(row => row.date === date);
    const locked = date <= today || !!published;
    const allowed = locked ? [] : quizActions(role, actor, current);
    const picks = current?.content.kind === 'quiz' ? current.content.picks : [];
    const edit = allowed.includes('save');
    const rows = locked || (!edit && !picks.length) ? [] :
      await db.execute<CandidateRow>(candidatesSql(edit ? batchSize + 1 : 0, picks.map(p => p.key), offset, { today, date }));
    const choices = rows.filter(row => (edit && row.pick_no > offset && row.pick_no <= offset + batchSize) ||
      picks.some(p => p.key === row.pair_key)).map(preview);
    if (published) {
      const copies = await db.select().from(questions).where(inArray(questions.id, published.ids));
      for (const [i, subject] of DAILY_QUIZ_SUBJECTS.entries()) {
        const row = copies.find(q => q.id === published.ids[i]);
        if (!row) continue;
        choices.push({ key: row.externalId, subject, digest: '', answer: row.correctIndex,
          en: { text: row.textEn ?? '', options: row.optionsEn ?? [], explanation: row.explanationEn ?? '' },
          hi: { text: row.textHi ?? '', options: row.optionsHi ?? [], explanation: row.explanationHi ?? '' } });
      }
    }
    return { today, date, offset, choices, allowed, picks, expected: current?.id ?? null, reason: current?.reason,
      stale: !locked && !!current && !matches(rows, picks), more: edit && rows.some(r => r.pick_no === offset + batchSize + 1),
      days: month.days.map(day => ({ day, action: scheduled.some(r => r.date === day) ? 'publish' as const :
        events.find(e => e.content.kind === 'quiz' && e.content.date === day)?.action })) };
  }, override);
}

export async function changeQuiz(actor: string, input: unknown, override?: DbClient) {
  const parsed = quizCommand.safeParse(input);
  if (!parsed.success) return 'invalid' as const;
  const cmd = parsed.data;
  return withDb(db => db.transaction(async tx => {
    const role = await member(tx, actor);
    if (!role) return 'forbidden' as const;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:catalog-review'))`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:daily-quiz-schedule'))`);
    const [current] = await tx.select().from(catalogEvents).where(sql`${quizKind} and ${eventDay} = ${cmd.date}`)
      .orderBy(desc(catalogEvents.sequence)).limit(1);
    if (!quizActions(role, actor, current).includes(cmd.action)) return 'forbidden' as const;
    if ((current?.id ?? null) !== cmd.expected || cmd.date <= istDateString()) return 'conflict' as const;
    const [taken] = await tx.select().from(dailyQuizzes).where(eq(dailyQuizzes.quizDate, cmd.date));
    if (taken) return 'conflict' as const;
    const picks = cmd.action === 'save' ? cmd.picks : current?.content.kind === 'quiz' ? current.content.picks : [];
    if (cmd.action !== 'return') {
      const rows = await tx.execute<CandidateRow>(candidatesSql(0, picks.map(p => p.key), 0, { today: istDateString(), date: cmd.date }));
      if (!matches(rows, picks)) return 'conflict' as const;
      if (cmd.action === 'publish') {
        const copies = picks.map(p => {
          const row = rows.find(r => r.pair_key === p.key);
          if (!row) throw new Error('Missing reviewed question');
          return quizQuestion(row, dailyQuizExternalId(p.key));
        });
        const inserted = await tx.insert(questions).values(copies).returning({ id: questions.id, key: questions.externalId });
        const questionIds = copies.map(copy => {
          const found = inserted.find(row => row.key === copy.externalId);
          if (!found) throw new Error('Missing scheduled question');
          return found.id;
        });
        await tx.insert(dailyQuizzes).values({ quizDate: cmd.date, questionIds });
      }
    }
    await tx.insert(catalogEvents).values({ targetId: current?.targetId ?? randomUUID(), sequence: (current?.sequence ?? 0) + 1,
      action: cmd.action, actorId: actor, authorId: cmd.action === 'save' ? actor : current?.authorId ?? actor,
      reason: cmd.action === 'return' ? cmd.reason : null, baseline: '', content: { kind: 'quiz', date: cmd.date, picks } });
    return 'saved' as const;
  }), override);
}
