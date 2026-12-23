-- Read-only release inventory. Run with a database operator role.
-- Returns metadata and aggregate counts only. Interpret alongside docs/DEPLOY.md.
with expected(migration, visibility, names) as (
  values
    ('0001','catalog',array['exams','exam_sections','chapters','mock_tests','typing_passages']),
    ('0001','own',array['profiles','test_attempts','user_chapter_stats','user_bookmarks',
                         'user_typing_scores','user_daily_quiz_attempts']),
    ('0001','private',array['questions','mock_test_questions','daily_quizzes','score_histogram']),
    ('0003','private',array['guest_grade_receipts']),
    ('0004','private',array['staff_members','staff_activity']),
    ('0005','private',array['faq_events']),
    ('0006','private',array['faq_releases']),
    ('0007','private',array['paper_versions','paper_starts']),
    ('0008','private',array['catalog_events']),
    ('0009','private',array['catalog_builds']),
    ('0010','private',array['question_reports']),
    ('0011','private',array['student_changes'])
), inventory as (
  select migration, visibility, name, c.oid, c.relrowsecurity
  from expected cross join lateral unnest(names) as t(name)
  left join pg_class c on c.relnamespace='public'::regnamespace and c.relname=t.name and c.relkind='r'
), access_issues as (
  select name, client
  from inventory cross join (values ('anon'),('authenticated')) roles(client)
  where oid is not null and (
    has_table_privilege(client,oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    or has_any_column_privilege(client,oid,'INSERT,UPDATE,REFERENCES')
    or has_any_column_privilege(client,oid,'SELECT') <>
       (visibility='catalog' or (visibility='own' and client='authenticated'))
  )
), paper_check as (
  select t.id, count(s.id) as usable
  from public.mock_tests t
  left join public.mock_test_questions m on m.test_id=t.id
  left join public.questions q on q.id=m.question_id and q.status='published'
  left join public.exam_sections s on s.id=m.section_id and q.id is not null
  where t.is_published group by t.id
)
select
  pg_database_size(current_database()) as database_bytes,
  (select count(*) from paper_check) as published,
  (select count(*) from paper_check where usable=0) as empty_papers,
  (select count(*) from public.test_attempts) as saved_attempts,
  (select count(*) from inventory where oid is not null) as present,
  (select array_agg(migration || '/' || name order by migration,name) from inventory where oid is null) as missing,
  (select array_agg(name) from inventory where not relrowsecurity) as rls_disabled,
  (select array_agg(name || '/' || client) from access_issues) as grant_mismatches,
  (select array_agg(tablename) from pg_policies p join inventory i on i.name=p.tablename
    where p.schemaname='public' and (i.visibility='private' or p.cmd<>'SELECT')) as unexpected_policies,
  (select jsonb_object_agg(tablename,jsonb_build_object('roles',roles,'predicate',qual))
    from pg_policies where schemaname='public' and cmd='SELECT') as read_policies,
  (select count(*) from pg_policies where schemaname='public') as policy_count,
  (select array_agg(tablename) from pg_tables where schemaname='public'
    and tablename not in (select name from inventory)) as unlisted_tables,
  to_regclass('drizzle.__drizzle_migrations') is not null as drizzle_journal,
  to_regclass('public.guest_grade_receipts_age') is not null as receipt_index,
  exists(select from information_schema.columns where table_schema='public' and table_name='mock_tests'
    and column_name='marks_wrong' and numeric_precision=12 and numeric_scale=10) as marks_precision,
  exists(select from information_schema.columns where table_schema='public' and table_name='mock_tests'
    and column_name='language') as paper_language,
  exists(select from information_schema.columns where table_schema='public' and table_name='test_attempts'
    and column_name='version_id') as attempt_versions,
  to_regprocedure('public.capture_paper_versions(boolean)') is not null as snapshot_function;
