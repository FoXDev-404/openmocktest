import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { loadEnvConfig } from '@next/env';
import postgres from 'postgres';
import { releaseRunnerConfig, runnerAccount } from './release-runner-config';

const workingDirectory = resolve('.');
loadEnvConfig(workingDirectory);
const runnerEnv: NodeJS.ProcessEnv = { ...process.env };
for (const key of Object.keys(runnerEnv)) {
  if (key.startsWith('TEST_') || key === 'CLOUDFLARE_API_TOKEN' ||
      key === 'SUPABASE_SERVICE_ROLE_KEY' || key === 'ADMIN_IMPORT_SECRET' ||
      key === 'CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE') {
    delete runnerEnv[key];
  }
}
runnerEnv.CLOUDFLARE_ACCOUNT_ID = runnerAccount;

function checkAccount() {
  const result = spawnSync(process.execPath, [
    resolve('node_modules/wrangler/bin/wrangler.js'), 'whoami', '--json',
  ], { cwd: workingDirectory, env: runnerEnv, encoding: 'utf8', windowsHide: true });
  if (result.error || result.status !== 0) throw new Error('Cloudflare login unavailable');
  const value: unknown = JSON.parse(result.stdout);
  if (!value || typeof value !== 'object' || !('accounts' in value) || !Array.isArray(value.accounts) ||
      !value.accounts.some(account => typeof account === 'object' && account !== null &&
        'id' in account && account.id === runnerAccount)) {
    throw new Error('Cloudflare account does not match');
  }
}

async function checkDatabase() {
  const config = releaseRunnerConfig(runnerEnv);
  const db = postgres(config.databaseUrl, { prepare: false, max: 1, ssl: 'require', connect_timeout: 10 });
  try {
    const state = await db.begin('isolation level repeatable read read only', async tx => {
      const [identity] = await tx.unsafe("select current_database() as database, (select count(*) from public.staff_members s join auth.users u on u.id=s.user_id where s.role='super_admin' and u.email_confirmed_at is not null and u.raw_app_meta_data->>'provider'='google') as owners, (select count(*) from public.faq_releases where state in ('queued','building','deploying')) as faq, (select count(*) from public.catalog_builds where state in ('queued','building')) as catalog");
      return identity;
    });
    const url = new URL(config.databaseUrl);
    if (url.hostname !== config.database || url.port !== '6543' || state?.database !== 'postgres' ||
        Number(state.owners) !== 1 || Number(state.faq) !== 0 ||
        Number(state.catalog) !== 0) {
      throw new Error('Release checks found pending work or an invalid database target');
    }
  } finally { await db.end(); }
}

async function run() {
  const data = process.env.LOCALAPPDATA;
  if (!data) throw new Error('Windows user data directory unavailable');
  const logs = join(data, 'OpenMockTest', 'Logs');
  await mkdir(logs, { recursive: true });
  const output = createWriteStream(join(logs, 'cms-release-runner.log'), { flags: 'a', mode: 0o600 });
  output.write('\r\nRunner preflight started ' + new Date().toISOString() + '\r\n');
  try {
    releaseRunnerConfig(runnerEnv);
    output.write('Checking Cloudflare account\r\n');
    checkAccount();
    output.write('Checking production database and queues\r\n');
    await checkDatabase();
    if (process.argv.includes('--check-only')) {
      output.end('Release runner checks passed\r\n');
      console.info('Release runner checks passed');
      return;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown preflight error';
    output.end('Runner preflight failed: ' + message.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[database-url]') + '\r\n');
    throw error;
  }
  output.write('Runner started ' + new Date().toISOString() + '\r\n');
  const child = spawn(process.execPath, [
    '--import', 'tsx', resolve('data/scripts/faq-runner.ts'), '--deploy', '--watch',
  ], { cwd: workingDirectory, env: runnerEnv, windowsHide: true, stdio: ['ignore', output, output] });
  child.once('error', () => { output.end('Runner start failed\r\n'); process.exitCode = 1; });
  child.once('exit', (code, signal) => {
    output.end('Runner stopped ' + (code ?? signal ?? 'unknown') + '\r\n');
    process.exitCode = code || 1;
  });
}

run().catch(error => {
  console.error(error instanceof Error ? error.message : 'Release runner check failed');
  process.exitCode = 1;
});
