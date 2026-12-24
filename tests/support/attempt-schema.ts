import { readFile } from 'node:fs/promises';
import { sql } from 'drizzle-orm';
import type { DbClient } from '@/db/client';

// Both integration suites can be the first worker on an empty test database.
export async function ensureAttemptSchema(db: DbClient) {
  await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('omt-integration-schema'))`);
    const [auth] = await tx.execute(sql`select to_regclass('auth.users') as present`);
    if (!auth?.present) {
      await tx.execute(sql`create schema if not exists auth`);
      await tx.execute(sql`create table auth.users (
        id uuid primary key, raw_user_meta_data jsonb, raw_app_meta_data jsonb,
        email_confirmed_at timestamptz, email text
      )`);
    }
    for (const [table, files] of Object.entries({
      test_attempts: ['0001_init', '0002_ntpc_language_and_precision', '0003_guest_grade_receipts'],
      staff_members: ['0004_staff_access'],
      paper_versions: ['0007_paper_versions'],
      catalog_events: ['0008_catalog_review'],
      catalog_builds: ['0009_catalog_builds'],
      question_reports: ['0010_question_reports'],
      student_changes: ['0011_student_changes'],
    })) {
      const [existing] = await tx.execute(sql`select to_regclass(${'public.' + table}) as present`);
      if (existing?.present) continue;
      for (const file of files) {
        const migration = await readFile('src/db/migrations/' + file + '.sql', 'utf8');
        for (const statement of migration.split('--> statement-breakpoint')) {
          if (statement.trim()) await tx.execute(sql.raw(statement));
        }
      }
    }
    const [rpc] = await tx.execute(
      sql`select to_regprocedure('public.dashboard_summary(text,timestamp with time zone)') as present`,
    );
    if (!rpc?.present) {
      const migration = await readFile('src/db/migrations/0013_dashboard_rpcs.sql', 'utf8');
      for (const statement of migration.split('--> statement-breakpoint')) {
        if (statement.trim()) await tx.execute(sql.raw(statement));
      }
    }
    const [layoutIdx] = await tx.execute(
      sql`select to_regclass('public.catalog_events_published_page_layout_idx') as present`,
    );
    if (!layoutIdx?.present) {
      const migration = await readFile('src/db/migrations/0015_catalog_events_published_page_layout_idx.sql', 'utf8');
      for (const statement of migration.split('--> statement-breakpoint')) {
        if (statement.trim()) await tx.execute(sql.raw(statement));
      }
    }
    const [mtqIdx] = await tx.execute(
      sql`select to_regclass('public.mock_test_questions_question_test_idx') as present`,
    );
    if (!mtqIdx?.present) {
      const migration = await readFile('src/db/migrations/0016_mock_test_questions_question_test_idx.sql', 'utf8');
      for (const statement of migration.split('--> statement-breakpoint')) {
        if (statement.trim()) await tx.execute(sql.raw(statement));
      }
    }
  });
}
