import { sql } from 'drizzle-orm';
import type { DailyQuizSubject } from '../lib/daily-quiz-schedule';
import type { OptionIndex } from '../types/domain';
import type { questions } from '../db/schema';

export type CandidateRow = {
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

// Position, chapter and answer index suggest pairs for editorial review.
// Those fields alone do not establish that the questions are translations.
export const candidatesSql = (needed: number, keys: string[] = [], offset = 0, calendar?: { today: string; date: string }) => sql`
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
      ${calendar ? sql`and not exists (
        select 1 from (
          select distinct on (target_id) content, action from catalog_events
          where content->>'kind' = 'quiz' and content->>'date' > ${calendar.today}
            and content->>'date' <> ${calendar.date}
          order by target_id, sequence desc
        ) pending
        cross join lateral jsonb_array_elements(pending.content->'picks') pick
        where pending.action <> 'publish' and pick->>'key' = en.pair_key
          and not exists (select 1 from daily_quizzes d where d.quiz_date::text = pending.content->>'date')
      )` : sql.empty()}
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
  where (pick_no > ${offset} and pick_no <= ${offset + needed})
    ${keys.length ? sql`or pair_key in (${sql.join(keys.map(key => sql`${key}`), sql`, `)})` : sql.empty()}
  order by subject_key, pick_no
`;


export function quizQuestion(candidate: CandidateRow, externalId: string): typeof questions.$inferInsert {
  return {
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
  };
}
