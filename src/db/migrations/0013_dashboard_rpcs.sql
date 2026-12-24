CREATE INDEX IF NOT EXISTS "test_attempts_user_submitted_attempt_id_idx"
  ON "public"."test_attempts" USING btree ("user_id", "submitted_at" DESC NULLS LAST, "attempt_no" DESC NULLS LAST, "id");
--> statement-breakpoint

create or replace function public.dashboard_summary(
  p_target_exam_slug text default null,
  p_now timestamptz default now()
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with user_attempts as (
    select
      ta.id,
      ta.test_id,
      ta.accuracy::double precision as accuracy,
      ta.attempt_no,
      ta.submitted_at,
      ta.chapter_summary_json,
      mt.slug as test_slug,
      mt.title_en,
      mt.title_hi,
      mt.exam_id,
      coalesce(e.slug, '') as exam_slug,
      row_number() over (order by ta.submitted_at desc, ta.attempt_no desc, ta.id asc) as rn_desc,
      row_number() over (order by ta.submitted_at asc, ta.attempt_no asc, ta.id desc) as rn_asc,
      count(*) over () as total_count
    from public.test_attempts ta
    inner join public.mock_tests mt on mt.id = ta.test_id
    left join public.exams e on e.id = mt.exam_id
    where ta.user_id = (select auth.uid())
  ),
  totals as (
    select
      count(*)::int as attempt_count,
      case
        when count(*) > 0 then floor(avg(accuracy)::numeric + 0.5)::int
        else null
      end as accuracy_int,
      case
        when count(*) > 0 then (floor((avg(accuracy) * 10)::numeric + 0.5) / 10)::double precision
        else null
      end as avg_accuracy_all,
      case
        when count(*) filter (where rn_desc <= 10) > 0
          then (floor((avg(accuracy) filter (where rn_desc <= 10) * 10)::numeric + 0.5) / 10)::double precision
        else null
      end as avg_accuracy_recent10,
      case
        when count(*) > 0 then floor(max(accuracy)::numeric + 0.5)::int
        else null
      end as best_accuracy_int,
      case
        when count(*) > 0 then (floor((max(accuracy) * 10)::numeric + 0.5) / 10)::double precision
        else null
      end as best_accuracy,
      count(*) filter (where submitted_at >= p_now - interval '7 days')::int as this_week
    from user_attempts
  ),
  improvement_calc as (
    select
      case
        when max(total_count) >= 2 then
          (
            floor(
              (
                (
                  avg(accuracy) filter (where rn_desc <= least(5, total_count - least(5, total_count - 1)))
                  - avg(accuracy) filter (where rn_asc <= least(5, total_count - 1))
                ) * 10
              )::numeric + 0.5
            ) / 10
          )::double precision
        else null
      end as improvement
    from user_attempts
  ),
  distinct_days as (
    select distinct (submitted_at at time zone 'Asia/Kolkata')::date as ist_day
    from user_attempts
  ),
  all_streaks as (
    select
      min(ist_day) as start_day,
      max(ist_day) as end_day,
      count(*)::int as run_len
    from (
      select
        ist_day,
        ist_day - (row_number() over (order by ist_day asc))::int as grp
      from distinct_days
    ) grouped
    group by grp
  ),
  past_streaks as (
    select
      max(ist_day) as end_day,
      count(*)::int as run_len
    from (
      select
        ist_day,
        ist_day - (row_number() over (order by ist_day asc))::int as grp
      from distinct_days
      where ist_day <= (p_now at time zone 'Asia/Kolkata')::date
    ) grouped
    group by grp
  ),
  streak_metrics as (
    select
      coalesce(
        (
          select run_len
          from past_streaks
          where end_day in (
            (p_now at time zone 'Asia/Kolkata')::date,
            (p_now at time zone 'Asia/Kolkata')::date - 1
          )
          order by end_day desc
          limit 1
        ),
        0
      )::int as current_streak,
      coalesce((select max(run_len) from all_streaks), 0)::int as best_streak
  ),
  exam_section_agg as (
    select
      ua.exam_id,
      entry->>'sectionCode' as section_code,
      sum((entry->>'attempted')::int)::int as attempted,
      sum((entry->>'right')::int)::int as right_count
    from user_attempts ua
    cross join lateral jsonb_array_elements(ua.chapter_summary_json) as entry
    group by ua.exam_id, entry->>'sectionCode'
  ),
  best_section_labels as (
    select distinct on (esa.section_code)
      esa.section_code,
      es.name_en,
      es.name_hi
    from exam_section_agg esa
    inner join public.exam_sections es
      on es.exam_id = esa.exam_id
     and es.code::text = esa.section_code
    order by esa.section_code, esa.attempted desc, esa.exam_id asc
  ),
  subject_totals as (
    select
      section_code,
      sum(right_count)::int as right_count,
      sum(attempted)::int as attempted
    from exam_section_agg
    group by section_code
    having sum(attempted) > 0
  ),
  subjects_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'code', st.section_code,
          'nameEn', bsl.name_en,
          'nameHi', bsl.name_hi,
          'right', st.right_count,
          'attempted', st.attempted,
          'accuracy', (floor(((100.0 * st.right_count) / st.attempted) * 10 + 0.5) / 10)::double precision
        )
        order by st.section_code collate "C" asc, st.attempted desc
      ),
      '[]'::jsonb
    ) as subjects
    from subject_totals st
    left join best_section_labels bsl on bsl.section_code = st.section_code
  ),
  practised as (
    select coalesce(sum(attempted), 0)::int as questions_practised
    from exam_section_agg
  ),
  coverage as (
    select count(distinct regexp_replace(ua.test_slug, '-(en|hi)$', ''))::int as target_exam_attempted
    from user_attempts ua
    where p_target_exam_slug is not null
      and (
        case
          when ua.exam_slug = 'rrb-ntpc' then
            case
              when ua.test_slug like '%-undergraduate-%' then 'rrb-ntpc-undergraduate'
              else 'rrb-ntpc-graduate'
            end
          else ua.exam_slug
        end
      ) = p_target_exam_slug
  ),
  trend_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', ua.id,
          'accuracy', ua.accuracy,
          'titleEn', ua.title_en,
          'titleHi', ua.title_hi,
          'submittedAt', ua.submitted_at
        )
        order by ua.rn_desc desc
      ),
      '[]'::jsonb
    ) as trend
    from user_attempts ua
    where ua.rn_desc <= 10
  )
  select jsonb_build_object(
    'count', t.attempt_count,
    'accuracy', t.accuracy_int,
    'avgAccuracyRecent10', t.avg_accuracy_recent10,
    'avgAccuracyAll', t.avg_accuracy_all,
    'bestAccuracyInt', t.best_accuracy_int,
    'bestAccuracy', t.best_accuracy,
    'questionsPractised', p.questions_practised,
    'thisWeek', t.this_week,
    'streak', sm.current_streak,
    'bestStreak', sm.best_streak,
    'improvement', ic.improvement,
    'targetExamAttempted', cov.target_exam_attempted,
    'subjects', sj.subjects,
    'trend', tj.trend
  )
  from totals t
  cross join improvement_calc ic
  cross join streak_metrics sm
  cross join practised p
  cross join coverage cov
  cross join subjects_json sj
  cross join trend_json tj;
$$;
--> statement-breakpoint

revoke execute on function public.dashboard_summary(text, timestamptz) from public, anon, authenticated, service_role;
--> statement-breakpoint
grant execute on function public.dashboard_summary(text, timestamptz) to authenticated;
--> statement-breakpoint

create or replace function public.dashboard_attempt_history(
  p_limit integer default 20,
  p_direction text default 'after',
  p_cursor_submitted_at timestamptz default null,
  p_cursor_attempt_no smallint default null,
  p_cursor_id uuid default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select
      least(greatest(coalesce(p_limit, 20), 1), 20)::int as page_size,
      case when p_direction = 'before' then 'before' else 'after' end as dir,
      (p_cursor_submitted_at is not null and p_cursor_attempt_no is not null and p_cursor_id is not null) as has_cursor
  ),
  ranked_attempts as (
    select
      ta.id,
      ta.test_id,
      ta.score::double precision as score,
      ta.accuracy::double precision as accuracy,
      ta.correct,
      ta.wrong,
      ta.unattempted,
      ta.attempt_no,
      ta.submitted_at,
      round(
        (
          ta.score - lag(ta.score) over (
            partition by ta.test_id
            order by ta.submitted_at asc, ta.attempt_no asc, ta.id desc
          )
        )::numeric,
        2
      )::double precision as delta,
      mt.slug as test_slug,
      mt.title_en,
      mt.title_hi,
      mt.total_marks::double precision as total_marks,
      mt.exam_id,
      mt.kind as test_kind,
      e.slug as exam_slug
    from public.test_attempts ta
    inner join public.mock_tests mt on mt.id = ta.test_id
    left join public.exams e on e.id = mt.exam_id
    where ta.user_id = (select auth.uid())
  ),
  after_candidates as (
    select ra.*
    from ranked_attempts ra
    cross join params p
    where p.dir = 'after'
      and (
        not p.has_cursor
        or ra.submitted_at < p_cursor_submitted_at
        or (ra.submitted_at = p_cursor_submitted_at and ra.attempt_no < p_cursor_attempt_no)
        or (ra.submitted_at = p_cursor_submitted_at and ra.attempt_no = p_cursor_attempt_no and ra.id > p_cursor_id)
      )
    order by ra.submitted_at desc, ra.attempt_no desc, ra.id asc
    limit (select page_size + 1 from params)
  ),
  before_candidates as (
    select ra.*
    from ranked_attempts ra
    cross join params p
    where p.dir = 'before'
      and p.has_cursor
      and (
        ra.submitted_at > p_cursor_submitted_at
        or (ra.submitted_at = p_cursor_submitted_at and ra.attempt_no > p_cursor_attempt_no)
        or (ra.submitted_at = p_cursor_submitted_at and ra.attempt_no = p_cursor_attempt_no and ra.id < p_cursor_id)
      )
    order by ra.submitted_at asc, ra.attempt_no asc, ra.id desc
    limit (select page_size + 1 from params)
  ),
  before_needs_fallback as (
    select
      (select dir = 'before' and has_cursor from params)
      and (select count(*) from before_candidates) < (select page_size from params) as use_first_page
  ),
  first_page_fallback as (
    select ra.*
    from ranked_attempts ra
    where (select use_first_page from before_needs_fallback)
    order by ra.submitted_at desc, ra.attempt_no desc, ra.id asc
    limit (select page_size + 1 from params)
  ),
  page_rows as (
    select *
    from (
      select * from after_candidates
      limit (select page_size from params)
    ) a
    where (select dir = 'after' from params)
    union all
    select *
    from (
      select * from before_candidates
      limit (select page_size from params)
    ) b
    where (select dir = 'before' and has_cursor from params)
      and not (select use_first_page from before_needs_fallback)
    union all
    select *
    from (
      select * from first_page_fallback
      limit (select page_size from params)
    ) f
    where (select use_first_page from before_needs_fallback)
  ),
  ordered_page as (
    select *
    from page_rows
    order by submitted_at desc, attempt_no desc, id asc
  ),
  bounds as (
    select
      (select submitted_at from ordered_page order by submitted_at desc, attempt_no desc, id asc limit 1) as first_submitted_at,
      (select attempt_no from ordered_page order by submitted_at desc, attempt_no desc, id asc limit 1) as first_attempt_no,
      (select id from ordered_page order by submitted_at desc, attempt_no desc, id asc limit 1) as first_id,
      (select submitted_at from ordered_page order by submitted_at asc, attempt_no asc, id desc limit 1) as last_submitted_at,
      (select attempt_no from ordered_page order by submitted_at asc, attempt_no asc, id desc limit 1) as last_attempt_no,
      (select id from ordered_page order by submitted_at asc, attempt_no asc, id desc limit 1) as last_id
  ),
  nav_flags as (
    select
      case
        when (select dir = 'after' from params) then
          (select count(*) from after_candidates) > (select page_size from params)
        when (select use_first_page from before_needs_fallback) then
          (select count(*) from first_page_fallback) > (select page_size from params)
        else
          exists (
            select 1
            from ranked_attempts ra
            cross join bounds b
            where b.last_id is not null
              and (
                ra.submitted_at < b.last_submitted_at
                or (ra.submitted_at = b.last_submitted_at and ra.attempt_no < b.last_attempt_no)
                or (ra.submitted_at = b.last_submitted_at and ra.attempt_no = b.last_attempt_no and ra.id > b.last_id)
              )
          )
      end as has_next,
      case
        when not (select has_cursor from params) then false
        when (select use_first_page from before_needs_fallback) then false
        when (select dir = 'before' from params) then
          (select count(*) from before_candidates) > (select page_size from params)
        else
          exists (
            select 1
            from ranked_attempts ra
            cross join bounds b
            where b.first_id is not null
              and (
                ra.submitted_at > b.first_submitted_at
                or (ra.submitted_at = b.first_submitted_at and ra.attempt_no > b.first_attempt_no)
                or (ra.submitted_at = b.first_submitted_at and ra.attempt_no = b.first_attempt_no and ra.id < b.first_id)
              )
          )
      end as has_prev
  )
  select jsonb_build_object(
    'items', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', op.id,
            'test_id', op.test_id,
            'score', op.score,
            'accuracy', op.accuracy,
            'correct', op.correct,
            'wrong', op.wrong,
            'unattempted', op.unattempted,
            'attempt_no', op.attempt_no,
            'submitted_at', op.submitted_at,
            'delta', op.delta,
            'exam_slug', op.exam_slug,
            'mock_tests', jsonb_build_object(
              'slug', op.test_slug,
              'title_en', op.title_en,
              'title_hi', op.title_hi,
              'total_marks', op.total_marks,
              'exam_id', op.exam_id,
              'kind', op.test_kind
            )
          )
          order by op.submitted_at desc, op.attempt_no desc, op.id asc
        )
        from ordered_page op
      ),
      '[]'::jsonb
    ),
    'hasNext', nf.has_next,
    'hasPrev', nf.has_prev
  )
  from nav_flags nf;
$$;
--> statement-breakpoint

revoke execute on function public.dashboard_attempt_history(integer, text, timestamptz, smallint, uuid) from public, anon, authenticated, service_role;
--> statement-breakpoint
grant execute on function public.dashboard_attempt_history(integer, text, timestamptz, smallint, uuid) to authenticated;
--> statement-breakpoint

create or replace function public.dashboard_time_analysis()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with user_attempts as (
    select
      ta.id,
      ta.time_taken_sec,
      ta.responses_json,
      ta.submitted_at,
      ta.attempt_no,
      mt.title_en,
      mt.title_hi,
      row_number() over (order by ta.submitted_at desc, ta.attempt_no desc, ta.id asc) as rn_desc
    from public.test_attempts ta
    inner join public.mock_tests mt on mt.id = ta.test_id
    where ta.user_id = (select auth.uid())
  ),
  attempt_totals as (
    select
      count(*)::int as attempt_count,
      coalesce(sum(time_taken_sec), 0)::double precision as total_time_sec,
      case
        when count(*) > 0 then (sum(time_taken_sec)::double precision / count(*))
        else null
      end as avg_per_test_sec
    from user_attempts
  ),
  question_times as (
    select
      (entry.value->>'t')::double precision as t
    from user_attempts ua
    cross join lateral jsonb_each(ua.responses_json) as entry
    where entry.value ? 't' and entry.value->>'t' is not null
  ),
  question_agg as (
    select
      count(*)::int as total_questions,
      case
        when count(*) > 0 then avg(t)::double precision
        else null
      end as avg_per_question_sec,
      count(*) filter (where t < 30)::int as under30,
      count(*) filter (where t >= 30 and t < 60)::int as thirty_to_sixty,
      count(*) filter (where t >= 60 and t < 90)::int as sixty_to_ninety,
      count(*) filter (where t >= 90)::int as over_ninety
    from question_times
  ),
  recent_attempts as (
    select
      ua.id,
      ua.title_en,
      ua.title_hi,
      ua.submitted_at,
      ua.time_taken_sec,
      ua.rn_desc,
      coalesce(q.question_count, 0)::int as question_count,
      q.avg_sec_per_question
    from user_attempts ua
    left join lateral (
      select
        count(*)::int as question_count,
        case
          when count(*) > 0 then avg((entry.value->>'t')::double precision)::double precision
          else null
        end as avg_sec_per_question
      from jsonb_each(ua.responses_json) as entry
      where entry.value ? 't' and entry.value->>'t' is not null
    ) q on true
    where ua.rn_desc <= 10
  )
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'totalTimeSec', atot.total_time_sec,
      'avgPerTestSec', atot.avg_per_test_sec,
      'avgPerQuestionSec', qagg.avg_per_question_sec,
      'totalQuestions', qagg.total_questions
    ),
    'pace', jsonb_build_array(
      jsonb_build_object('key', 'under30', 'count', qagg.under30),
      jsonb_build_object('key', 'thirtyToSixty', 'count', qagg.thirty_to_sixty),
      jsonb_build_object('key', 'sixtyToNinety', 'count', qagg.sixty_to_ninety),
      jsonb_build_object('key', 'overNinety', 'count', qagg.over_ninety)
    ),
    'perAttempt', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', ra.id,
            'titleEn', ra.title_en,
            'titleHi', ra.title_hi,
            'submittedAt', ra.submitted_at,
            'timeTakenSec', ra.time_taken_sec,
            'questionCount', ra.question_count,
            'avgSecPerQuestion', ra.avg_sec_per_question
          )
          order by ra.rn_desc asc
        )
        from recent_attempts ra
      ),
      '[]'::jsonb
    )
  )
  from attempt_totals atot
  cross join question_agg qagg;
$$;
--> statement-breakpoint

revoke execute on function public.dashboard_time_analysis() from public, anon, authenticated, service_role;
--> statement-breakpoint
grant execute on function public.dashboard_time_analysis() to authenticated;
