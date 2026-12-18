import { loadEnvConfig } from '@next/env';
import { readFile, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { sql, type SQL } from 'drizzle-orm';
import { createDb } from '../../src/db/client';
import { dailyQuizzes, questions } from '../../src/db/schema';
import {
  DAILY_QUIZ_SUBJECTS,
  addDaysIso,
  dailyQuizExternalId,
  isIsoDate,
  scheduleDates,
  type DailyQuizSubject,
} from '../../src/lib/daily-quiz-schedule';
import type { OptionIndex } from '../../src/types/domain';

type Queryable = {
  execute(query: SQL): Promise<unknown>;
};

type CandidateRow = {
  pair_key: string;
  en_external_id: string;
  hi_external_id: string;
  subject_key: DailyQuizSubject;
  chapter_id: string;
  pick_no: number;
  text_en: string;
  text_hi: string;
  options_en: string[];
  options_hi: string[];
  correct_index: OptionIndex;
  explanation_en: string;
  explanation_hi: string;
  source_exam: string | null;
  source_date: string | null;
  source_shift: string | null;
  difficulty: number | null;
};

type SchedulePlan = {
  latest: string | null;
  startDate: string;
  endDate: string;
  range: string[];
  existingDates: string[];
  pendingDates: string[];
  candidates: CandidateRow[];
};

type CliOptions = {
  apply: boolean;
  checkBuffer: boolean;
  exportReview?: string;
  reviewFile?: string;
  days: number;
  from?: string;
};

const MAX_DAYS = 366;

// Position, chapter and answer index suggest pairs for editorial review.
// Those fields alone do not establish that the questions are translations.
const candidatesSql = (needed: number) => sql`
  with en as (
    select
      q.external_id, regexp_replace(q.external_id, '-en-q', '-q') as pair_key,
      q.chapter_id, q.text_en, q.options_en, q.correct_index, q.explanation_en,
      q.source_exam, q.source_date, q.source_shift, q.difficulty
    from questions q
    where q.status = 'published'
      and q.external_id ~ '-en-q[0-9]+$'
      and q.text_en is not null and q.options_en is not null and q.explanation_en is not null
      and q.image_url is null and q.passage_en is null
      and jsonb_typeof(q.options_en) = 'array' and jsonb_array_length(q.options_en) = 4
      and exists (
        select 1
        from mock_test_questions mtq
        join mock_tests mt on mt.id = mtq.test_id
        where mtq.question_id = q.id and mt.kind = 'pyq_shift'
          and mt.is_published = true and mt.language = 'en'
      )
  ), hi as (
    select
      q.external_id, regexp_replace(q.external_id, '-hi-q', '-q') as pair_key,
      q.chapter_id, q.text_hi, q.options_hi, q.correct_index, q.explanation_hi,
      q.difficulty
    from questions q
    where q.status = 'published'
      and q.external_id ~ '-hi-q[0-9]+$'
      and q.text_hi is not null and q.options_hi is not null and q.explanation_hi is not null
      and q.image_url is null and q.passage_hi is null
      and jsonb_typeof(q.options_hi) = 'array' and jsonb_array_length(q.options_hi) = 4
      and exists (
        select 1
        from mock_test_questions mtq
        join mock_tests mt on mt.id = mtq.test_id
        where mtq.question_id = q.id and mt.kind = 'pyq_shift'
          and mt.is_published = true and mt.language = 'hi'
      )
  ), pairs as (
    select
      en.pair_key, en.chapter_id, c.subject_key::text as subject_key,
      en.external_id as en_external_id, hi.external_id as hi_external_id,
      en.text_en, hi.text_hi, en.options_en, hi.options_hi,
      en.correct_index, en.explanation_en, hi.explanation_hi,
      en.source_exam, en.source_date, en.source_shift,
      coalesce(en.difficulty, hi.difficulty) as difficulty
    from en
    join hi using (pair_key)
    join chapters c on c.id = en.chapter_id
    where en.correct_index = hi.correct_index
      and en.chapter_id = hi.chapter_id
      and c.subject_key in ('gk', 'reasoning', 'maths')
      and btrim(en.text_en) <> '' and btrim(hi.text_hi) <> ''
      and char_length(en.text_en) <= 400 and char_length(hi.text_hi) <= 800
      and not exists (
        select 1 from jsonb_array_elements_text(en.options_en) opt
        where opt ~ '<[^>]+>' or opt ~ '&[a-zA-Z#0-9]+;'
      )
      and not exists (
        select 1 from jsonb_array_elements_text(hi.options_hi) opt
        where opt ~ '<[^>]+>' or opt ~ '&[a-zA-Z#0-9]+;'
      )
      and not exists (
        select 1 from questions existing
        where existing.external_id = 'daily-quiz-' || en.pair_key
      )
  ), ranked as (
    select
      p.*,
      row_number() over (
        partition by p.subject_key, p.chapter_id order by md5(p.pair_key)
      ) as chapter_rank,
      md5(p.chapter_id::text) as chapter_hash
    from pairs p
  ), ordered as (
    select
      r.*,
      row_number() over (
        partition by r.subject_key
        order by r.chapter_rank, r.chapter_hash, md5(r.pair_key)
      )::int as pick_no
    from ranked r
  )
  select
    pair_key, en_external_id, hi_external_id, subject_key, chapter_id::text as chapter_id, pick_no,
    text_en, text_hi, options_en, options_hi, correct_index::int as correct_index,
    explanation_en, explanation_hi, source_exam, source_date::text as source_date,
    source_shift, difficulty::int as difficulty
  from ordered
  where pick_no <= ${needed}
  order by subject_key, pick_no
`;

function parseArgs(argv: readonly string[]): CliOptions {
  let apply = false;
  let checkBuffer = false;
  let exportReview: string | undefined;
  let reviewFile: string | undefined;
  let requestedDays: number | undefined;
  let from: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--apply') {
      apply = true;
    } else if (arg === '--check-buffer') {
      checkBuffer = true;
    } else if (arg === '--export-review' || arg === '--review-file') {
      const value = argv[++index];
      if (!value || value.startsWith('--')) throw new Error(`${arg} requires a file path.`);
      if (arg === '--export-review') exportReview = value;
      else reviewFile = value;
    } else if (arg === '--days') {
      const value = argv[index + 1];
      index += 1;
      if (!value) throw new Error('--days requires a value.');
      requestedDays = Number(value);
    } else if (arg === '--from') {
      const value = argv[index + 1];
      index += 1;
      if (!value || !isIsoDate(value)) throw new Error('--from requires a YYYY-MM-DD date.');
      from = value;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  const days = requestedDays ?? (checkBuffer ? 7 : 30);
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
    throw new Error(`--days must be an integer between 1 and ${MAX_DAYS}.`);
  }
  if (checkBuffer && (apply || exportReview || reviewFile || from)) {
    throw new Error('--check-buffer can only be combined with --days.');
  }
  if ((apply && !reviewFile) || (!apply && reviewFile) || (apply && exportReview)) {
    throw new Error('Export and review a plan first. Use --apply with --review-file and the same date options.');
  }
  return { apply, checkBuffer, days, from, exportReview, reviewFile };
}

function istToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

async function loadPlan(executor: Queryable, options: CliOptions): Promise<SchedulePlan> {
  const latestRows = (await executor.execute(
    sql`select max(quiz_date)::text as latest from daily_quizzes`,
  )) as unknown as { latest: string | null }[];
  const latest = latestRows[0]?.latest ?? null;
  const startDate = options.from ?? (latest ? addDaysIso(latest, 1) : istToday());
  const range = scheduleDates(startDate, options.days);
  const endDate = range[range.length - 1];
  if (!endDate) throw new Error('Schedule range is empty.');

  const existingRows = (await executor.execute(sql`
    select quiz_date::text as quiz_date
    from daily_quizzes
    where quiz_date >= ${startDate} and quiz_date <= ${endDate}
    order by quiz_date
  `)) as unknown as { quiz_date: string }[];
  const existingDates = existingRows.map((row) => row.quiz_date);
  const existing = new Set(existingDates);
  const pendingDates = range.filter((date) => !existing.has(date));

  if (pendingDates.length === 0) {
    return { latest, startDate, endDate, range, existingDates, pendingDates, candidates: [] };
  }

  const candidates = (await executor.execute(
    candidatesSql(pendingDates.length),
  )) as unknown as CandidateRow[];
  for (const subject of DAILY_QUIZ_SUBJECTS) {
    const available = candidates.filter((candidate) => candidate.subject_key === subject).length;
    if (available < pendingDates.length) {
      throw new Error(
        `Not enough eligible bilingual ${subject} paper pairs: need ${pendingDates.length}, found ${available}.`,
      );
    }
  }

  return { latest, startDate, endDate, range, existingDates, pendingDates, candidates };
}

function previewText(value: string): string {
  const plain = value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return plain.length > 64 ? `${plain.slice(0, 61)}...` : plain;
}

function printPreview(plan: SchedulePlan, options: CliOptions): void {
  console.info(`Daily quiz schedule (${options.apply ? 'apply' : 'preview, no writes'})`);
  console.info(`  Latest existing quiz: ${plan.latest ?? 'none'}`);
  console.info(`  Range: ${plan.startDate} .. ${plan.endDate} (${plan.range.length} days)`);
  console.info(
    `  Existing dates in range: ${plan.existingDates.length}; new dates to schedule: ${plan.pendingDates.length}`,
  );

  if (plan.pendingDates.length === 0) {
    console.info('  Nothing to schedule.');
    return;
  }

  const counts = Object.fromEntries(
    DAILY_QUIZ_SUBJECTS.map((subject) => [
      subject,
      plan.candidates.filter((candidate) => candidate.subject_key === subject).length,
    ]),
  );
  console.info(
    `  Eligible paper pairs selected: ${JSON.stringify(counts)} (need ${plan.pendingDates.length} per subject)`,
  );

  const bySubject = new Map<DailyQuizSubject, Map<number, CandidateRow>>();
  for (const subject of DAILY_QUIZ_SUBJECTS) bySubject.set(subject, new Map());
  for (const candidate of plan.candidates) {
    bySubject.get(candidate.subject_key)?.set(candidate.pick_no, candidate);
  }

  for (let dayIndex = 0; dayIndex < Math.min(3, plan.pendingDates.length); dayIndex += 1) {
    const date = plan.pendingDates[dayIndex];
    if (!date) continue;
    const parts = DAILY_QUIZ_SUBJECTS.map((subject) => {
      const candidate = bySubject.get(subject)?.get(dayIndex + 1);
      return `${subject}: ${candidate ? previewText(candidate.text_en) : 'MISSING'}`;
    });
    console.info(`  ${date} | ${parts.join(' | ')}`);
  }
}

async function checkBuffer(db: Queryable, days: number): Promise<boolean> {
  const dates = scheduleDates(istToday(), days);
  const end = dates.at(-1);
  const rows = (await db.execute(sql`
    select quiz_date::text as date
    from daily_quizzes
    where quiz_date >= ${dates[0]} and quiz_date <= ${end}
  `)) as unknown as { date: string }[];
  const scheduled = new Set(rows.map(({ date }) => date));
  const missing = dates.filter((date) => !scheduled.has(date));
  console.info(`Daily quiz coverage: ${dates.length - missing.length}/${days} days from ${dates[0]} (IST).`);
  if (missing.length) console.warn(`Missing quiz dates: ${missing.join(', ')}`);
  return missing.length === 0;
}

function serializeReview(plan: SchedulePlan): string {
  return JSON.stringify({ version: 1, plan }, null, 2);
}

async function applySchedule(db: ReturnType<typeof createDb>, options: CliOptions, reviewed: unknown) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('openmocktest:daily-quiz-schedule'))`);
    const plan = await loadPlan(tx, options);
    if (plan.pendingDates.length === 0) {
      return { plan, insertedQuestions: 0, insertedQuizzes: 0 };
    }
    const currentReview: unknown = JSON.parse(serializeReview(plan));
    if (!isDeepStrictEqual(currentReview, reviewed)) {
      throw new Error('The candidate plan changed. Export the current plan and review every pair again.');
    }

    const bySubject = new Map<DailyQuizSubject, Map<number, CandidateRow>>();
    for (const subject of DAILY_QUIZ_SUBJECTS) bySubject.set(subject, new Map());
    for (const candidate of plan.candidates) {
      bySubject.get(candidate.subject_key)?.set(candidate.pick_no, candidate);
    }

    const dayToExternalIds = new Map<string, string[]>();
    const questionRows: (typeof questions.$inferInsert)[] = [];

    for (let dayIndex = 0; dayIndex < plan.pendingDates.length; dayIndex += 1) {
      const date = plan.pendingDates[dayIndex];
      if (!date) throw new Error(`Missing schedule date at index ${dayIndex}.`);
      const externalIds: string[] = [];
      for (const subject of DAILY_QUIZ_SUBJECTS) {
        const candidate = bySubject.get(subject)?.get(dayIndex + 1);
        if (!candidate) throw new Error(`Missing ${subject} candidate for ${date}.`);
        const externalId = dailyQuizExternalId(candidate.pair_key);
        externalIds.push(externalId);
        questionRows.push({
          externalId,
          chapterId: candidate.chapter_id,
          textEn: candidate.text_en,
          textHi: candidate.text_hi,
          optionsEn: candidate.options_en,
          optionsHi: candidate.options_hi,
          correctIndex: candidate.correct_index,
          explanationEn: candidate.explanation_en,
          explanationHi: candidate.explanation_hi,
          imageUrl: null,
          difficulty: candidate.difficulty,
          partDVariant: null,
          sourceExam: candidate.source_exam,
          sourceDate: candidate.source_date,
          sourceShift: candidate.source_shift,
          linksJson: null,
          status: 'published',
        });
      }
      dayToExternalIds.set(date, externalIds);
    }

    const inserted = await tx
      .insert(questions)
      .values(questionRows)
      .returning({ id: questions.id, externalId: questions.externalId });
    const idByExternal = new Map(inserted.map((row) => [row.externalId, row.id] as const));

    const quizRows = plan.pendingDates.map((date) => {
      const externalIds = dayToExternalIds.get(date);
      if (!externalIds || externalIds.length !== DAILY_QUIZ_SUBJECTS.length) {
        throw new Error(`Incomplete daily question set for ${date}.`);
      }
      const questionIds = externalIds.map((externalId) => {
        const id = idByExternal.get(externalId);
        if (!id) throw new Error(`Inserted daily question not found: ${externalId}`);
        return id;
      });
      if (new Set(questionIds).size !== questionIds.length) {
        throw new Error(`Duplicate daily question id for ${date}.`);
      }
      return { quizDate: date, questionIds };
    });

    await tx.insert(dailyQuizzes).values(quizRows);
    return { plan, insertedQuestions: inserted.length, insertedQuizzes: quizRows.length };
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  loadEnvConfig(process.cwd());
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  const db = createDb(databaseUrl);
  try {
    if (options.checkBuffer) {
      if (!(await checkBuffer(db, options.days))) process.exitCode = 1;
      return;
    }
    if (!options.apply) {
      const plan = await loadPlan(db, options);
      printPreview(plan, options);
      if (options.exportReview) {
        const report = serializeReview(plan);
        await writeFile(options.exportReview, report + '\n', { flag: 'wx' });
        console.info(`  Wrote candidate source IDs and content to ${options.exportReview}.`);
      }
      if (plan.pendingDates.length > 0) {
        console.info(
          'Review both languages, options, and keys for every pair before using --apply --review-file.',
        );
      }
      return;
    }

    if (!options.reviewFile) throw new Error('--apply requires --review-file.');
    const reviewed: unknown = JSON.parse(await readFile(options.reviewFile, 'utf8'));
    const result = await applySchedule(db, options, reviewed);
    printPreview(result.plan, options);
    console.info(
      `Scheduled ${result.insertedQuizzes} daily quizzes and created ${result.insertedQuestions} bilingual daily-quiz questions (${result.plan.startDate} .. ${result.plan.endDate}).`,
    );
  } finally {
    await db.$client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
