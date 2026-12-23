import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip, createGzip } from 'node:zlib';
import { loadEnvConfig } from '@next/env';
import postgres from 'postgres';
import { z } from 'zod';
import { rehearsalTarget } from './rehearsal-target';

// Baseline 0003, dependency order. Use stable primary-key ordering for comparisons.
const tables = {
  exams: 'id', exam_sections: 'id', chapters: 'id', mock_tests: 'id',
  questions: 'id', mock_test_questions: 'test_id,question_id', daily_quizzes: 'quiz_date',
  typing_passages: 'id', profiles: 'id', score_histogram: 'test_id,bucket',
  test_attempts: 'id', user_bookmarks: 'id', user_chapter_stats: 'user_id,chapter_id',
  user_daily_quiz_attempts: 'user_id,quiz_date', user_typing_scores: 'id',
  guest_grade_receipts: 'test_id,client_attempt_uid',
};
const manifest = z.strictObject({
  baseline: z.literal('0003'), created: z.iso.datetime(),
  digests: z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/)),
});
const options = { max: 1, prepare: false, connect_timeout: 10, onnotice: () => undefined };
let stage = 'arguments';

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}

async function digest(tx: postgres.TransactionSql, table: string, order: string, file?: string) {
  // Table and ordering come only from the fixed map above.
  const stream = await tx.unsafe('copy (select * from public.' + table + ' order by ' + order + ') to stdout').readable();
  const hash = createHash('sha256');
  if (file) {
    const tap = new Transform({ transform(chunk, _, done) { hash.update(chunk); done(null, chunk); } });
    await pipeline(stream, tap, createGzip(), createWriteStream(file, { flags: 'wx', mode: 0o600 }));
  } else {
    for await (const chunk of stream) hash.update(chunk);
  }
  return hash.digest('hex');
}

async function format(tx: postgres.TransactionSql) {
  await tx.unsafe("set local timezone='UTC'");
  await tx.unsafe("set local datestyle='ISO, YMD'");
}

async function backup(folder: string) {
  loadEnvConfig(process.cwd());
  const source = new URL(z.url().parse(process.env.DATABASE_URL));
  if (source.search === '?sslmode=require') source.search = '';
  check(['postgres:', 'postgresql:'].includes(source.protocol) && source.hostname.endsWith('.pooler.supabase.com') &&
    source.port === '6543' && !source.search &&
    source.username === 'postgres.' + new URL(z.url().parse(process.env.NEXT_PUBLIC_SUPABASE_URL)).hostname.split('.')[0],
  'Project mismatch');
  await mkdir(folder, { mode: 0o700 });
  const db = postgres(source.href, { ...options, ssl: 'require' });
  try {
    const data = await db.begin('isolation level repeatable read read only', async tx => {
      await format(tx);
      const actual = await tx`select tablename from pg_tables where schemaname='public'`;
      check(actual.length === Object.keys(tables).length && actual.every(r => Object.hasOwn(tables, r.tablename)),
        'Unexpected schema');
      const created = new Date().toISOString();
      const digests: Record<string, string> = {};
      for (const [table, order] of Object.entries(tables)) {
        stage = 'export ' + table;
        digests[table] = await digest(tx, table, order, join(folder, table + '.gz'));
      }
      return { baseline: '0003', created, digests };
    });
    await writeFile(join(folder, 'manifest.json'), JSON.stringify(manifest.parse(data), null, 2), { flag: 'wx', mode: 0o600 });
    console.info('Public snapshot complete', data.created, Object.keys(data.digests).length, 'tables');
  } finally { await db.end(); }
}

async function verify(folder: string) {
  const target = rehearsalTarget(process.env.DATABASE_URL, process.env.TEST_DATABASE_URL);
  const { digests } = manifest.parse(JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8')));
  const db = postgres(target.database, options);
  try {
    await db.begin(async tx => {
      const [identity] = await tx`select current_database() as name, inet_server_port() as port,
        host(inet_server_addr()) as host, to_regnamespace('auth') as auth,
        exists(select from pg_tables where schemaname='public') as populated`;
      check(identity?.name === target.name && identity.host === '127.0.0.1' && identity.port === target.port &&
        !identity.auth && !identity.populated, 'Expected an empty rehearsal DB');
      await format(tx);
      // Local FK scaffolding only. No hosted Auth credentials or sessions are copied.
      await tx`create schema auth`;
      await tx`create table auth.users(id uuid primary key, raw_user_meta_data jsonb, raw_app_meta_data jsonb,
        email_confirmed_at timestamptz, email text)`;
      await tx.unsafe("create function auth.uid() returns uuid language sql stable as 'select null::uuid'");
      const migrate = async (file: string) => {
        stage = file;
        const sql = await readFile('src/db/migrations/' + file + '.sql', 'utf8');
        for (const part of sql.split('--> statement-breakpoint')) if (part.trim()) await tx.unsafe(part);
      };
      for (const file of ['0001_init','0002_ntpc_language_and_precision','0003_guest_grade_receipts']) await migrate(file);
      for (const [table, order] of Object.entries(tables)) {
        stage = 'restore ' + table;
        if (table === 'profiles') await tx`create temporary table profile_copy (like public.profiles) on commit drop`;
        const dest = table === 'profiles' ? 'profile_copy' : 'public.' + table;
        await pipeline(createReadStream(join(folder, table + '.gz')), createGunzip(),
          await tx.unsafe('copy ' + dest + ' from stdin').writable());
        if (table === 'profiles') {
          await tx`alter table auth.users disable trigger on_auth_user_created`;
          await tx`insert into auth.users(id) select id from profile_copy`;
          await tx`alter table auth.users enable trigger on_auth_user_created`;
          await tx`insert into public.profiles select * from profile_copy`;
        }
        check(await digest(tx, table, order) === digests[table], 'Digest differs');
      }
      console.info('Verified restored tables', Object.keys(tables).length);
      const [before] = await tx.unsafe(await readFile('data/scripts/release-preflight.sql', 'utf8'));
      check(before?.present === '16' && before.empty_papers === '0', 'Invalid baseline');
      for (const file of ['0004_staff_access','0005_faq_review','0006_faq_releases','0007_paper_versions',
        '0008_catalog_review','0009_catalog_builds','0010_question_reports','0011_student_changes']) {
        const start = Date.now();
        await migrate(file);
        console.info(file, Date.now() - start, 'ms');
      }
      stage = 'postflight';
      const [after] = await tx.unsafe(await readFile('data/scripts/release-preflight.sql', 'utf8'));
      const [post] = await tx.unsafe(await readFile('data/scripts/release-postflight.sql', 'utf8'));
      check(after?.present === '26' && after.policy_count === '11' && after.published === before.published &&
        after.saved_attempts === before.saved_attempts && post?.missing_snapshots === '0' &&
        post.legacy_attempts === before.saved_attempts &&
        [after.missing, after.unlisted_tables, after.rls_disabled, after.grant_mismatches, after.unexpected_policies,
          post.missing_guards, post.snapshot_client_access].every(x => x === null), 'Postflight mismatch');
      console.info('Baseline bytes', before.database_bytes, 'postflight', post);
    });
  } finally { await db.end(); }
}

async function main() {
  const [action, path, ...extra] = process.argv.slice(2);
  check(path && isAbsolute(path) && !extra.length && (action === 'backup' || action === 'verify'), 'Invalid arguments');
  const folder = action === 'backup' ? join(await realpath(dirname(resolve(path))), basename(resolve(path))) : await realpath(path);
  const rel = relative(await realpath('.'), folder);
  check(isAbsolute(rel) || rel.startsWith('..' + sep), 'Use a private directory outside the repository');
  stage = action;
  if (action === 'backup') await backup(folder);
  else await verify(folder);
}

main().catch(error => {
  // COPY errors can contain records. Never print server messages or connection strings.
  console.error('Snapshot failed at', stage, error instanceof Error ? error.name : 'unknown',
    error instanceof postgres.PostgresError ? error.code : '');
  process.exitCode = 1;
});
