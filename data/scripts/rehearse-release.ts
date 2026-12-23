import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { desc, sql } from 'drizzle-orm';
import { createDb } from '../../src/db/client';
import { advanceRelease, buildSnapshot, queueRelease } from '../../src/db/faq-releases';
import { faqReleases } from '../../src/db/schema';
import { verifyFaqHtml } from '../../src/lib/faq-verification';
import { rehearsalTarget } from './rehearsal-target';

function check(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(reason);
}

function build() {
  const child = spawnSync(process.execPath, ['--import', 'tsx', resolve('data/scripts/faq-runner.ts'), '--local'],
    { stdio: 'inherit', windowsHide: true });
  check(child.status === 0, 'Local build failed');
}

async function rehearse() {
  const target = rehearsalTarget(process.env.DATABASE_URL, process.env.TEST_DATABASE_URL);
  const args = process.argv.slice(2);
  check(!args.length || (args.length === 1 && args[0] === '--recover-building'), 'Unexpected arguments');
  const db = createDb(target.database);
  const q = db.$client;
  try {
    const [identity] = await q`select current_database() as name, inet_server_port() as port,
      host(inet_server_addr()) as host`;
    check(identity?.name === target.name && identity.port === target.port && identity.host === '127.0.0.1',
      'Unexpected database connection');
    const latest = async () => (await db.select().from(faqReleases).orderBy(desc(faqReleases.id)).limit(1))[0];
    const initial = await latest();
    check(initial?.eventId && (initial.state === 'queued' || initial.state === 'failed' ||
      (initial.state === 'building' && args.includes('--recover-building'))),
      'Expected a pending publication. Only recover a stopped build on an isolated restore.');
    const [other] = await q`select 1 from faq_releases where id <> ${initial.id}
      and state in ('queued','building','deploying')`;
    const [busy] = await q`select 1 from catalog_builds where state = 'building'`;
    check(!other && !busy, 'Unexpected concurrent work');
    const before = await buildSnapshot(db);
    const queued = await q`select event_id from catalog_builds where state = 'queued'`;
    check(queued.length, 'Expected queued catalog work');
    for (const [table, migration] of [['question_reports', '0010_question_reports'], ['student_changes', '0011_student_changes']] as const) {
      const [row] = await q`select to_regclass(${'public.' + table}) is not null as present`;
      if (row?.present) continue;
      const source = await readFile('src/db/migrations/' + migration + '.sql', 'utf8');
      await db.transaction(async tx => {
        for (const statement of source.split('--> statement-breakpoint')) {
          if (statement.trim()) await tx.execute(sql.raw(statement));
        }
      });
      console.info('Applied', migration);
    }
    const [unsafe] = await q`select c.relname from pg_class c join pg_namespace n on c.relnamespace=n.oid
      where n.nspname='public' and c.relkind='r' and (not c.relrowsecurity or
        (c.relname not in ('exams','exam_sections','chapters','mock_tests','typing_passages','profiles',
          'test_attempts','user_chapter_stats','user_bookmarks','user_typing_scores','user_daily_quiz_attempts')
        and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE')
          or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE')
          or exists (select 1 from pg_policy p where p.polrelid=c.oid))))`;
    check(!unsafe, 'Unexpected table access');
    const [missing] = await q`select 1 from mock_tests t where is_published and not exists
      (select 1 from paper_versions v where v.test_id=t.id)`;
    check(!missing, 'Published paper without a snapshot');
    const counts = async () => (await q`select (select count(*) from profiles) as profiles,
      (select count(*) from test_attempts) as attempts, (select count(*) from paper_versions) as versions,
      (select count(*) from student_changes) as changes, (select count(*) from catalog_events) as catalog`)[0];
    const baseline = await counts();
    if (initial.state === 'building') await advanceRelease(db, initial.id, 'build');
    if (initial.state !== 'queued') {
      check(await queueRelease(db, initial.actorId, { expected: initial.id, kind: 'retry' }), 'Retry refused');
    }
    const verifyLive = async () => {
      const live = await buildSnapshot(db);
      check(live && verifyFaqHtml(await readFile('.next/server/app/index.html', 'utf8'), live.id, live.content),
        'HTML differs from live release');
      return live;
    };
    build();
    const published = await verifyLive();
    const current = await latest();
    check(current?.id === published.id && current.eventId === initial.eventId, 'Wrong publication');
    check(JSON.stringify(before?.content ?? null) !== JSON.stringify(published.content), 'No change to roll back');
    const rollback = { expected: published.id, kind: 'rollback' } as const;
    check(await queueRelease(db, initial.actorId, rollback), 'Rollback refused');
    check(!await queueRelease(db, initial.actorId, rollback), 'Duplicate rollback accepted');
    build();
    const restored = await verifyLive();
    check(restored.id > published.id && JSON.stringify(restored.content) === JSON.stringify(before?.content ?? null),
      'Rollback did not restore previous FAQ');
    build();
    const [pending] = await q`select 1 from catalog_builds where state <> 'live'
      and event_id in ${q(queued.map(row => row.event_id))}`;
    check(!pending && (await verifyLive()).id === restored.id, 'Catalog verification failed');
    check(JSON.stringify(await counts()) === JSON.stringify(baseline), 'Protected row counts changed');
    console.info('Verified publication', published.id, 'rollback', restored.id, 'catalog events', queued.length);
  } finally {
    await q.end();
  }
}

rehearse().catch(error => {
  console.error(error instanceof Error ? error.message : 'Rehearsal failed');
  process.exitCode = 1;
});
