-- Run after 0011. This is a read-only coverage check, not a release action.
select
  (select count(*) from public.mock_tests where is_published) as published,
  (select count(*) from public.mock_tests t where t.is_published and not exists
    (select from public.paper_versions v where v.test_id=t.id)) as missing_snapshots,
  (select count(*) from public.test_attempts where version_id is null) as legacy_attempts,
  (select count(*) from public.staff_members s join auth.users u on u.id=s.user_id
    where s.role='super_admin' and u.email_confirmed_at is not null
      and u.raw_app_meta_data->>'provider'='google') as verified_owners,
  (select count(*) from public.faq_releases where state in ('queued','building','deploying','failed')) as review_faq,
  (select count(*) from public.catalog_builds where state<>'live') as review_catalog,
  (select array_agg(t.trigger_name) from (values
    ('paper_versions','immutable_version'), ('paper_starts','immutable_start'),
    ('catalog_events','immutable_catalog_event')) t(table_name,trigger_name)
    where not exists (select from pg_trigger g where g.tgrelid=to_regclass('public.'||t.table_name)
      and g.tgname=t.trigger_name and g.tgenabled in ('O','A'))) as missing_guards,
  (select array_agg(client) from (values ('anon'),('authenticated')) roles(client)
    where has_function_privilege(client,'public.capture_paper_versions(boolean)','EXECUTE')) as snapshot_client_access,
  pg_total_relation_size('public.paper_versions') as snapshot_bytes,
  pg_database_size(current_database()) as database_bytes;
