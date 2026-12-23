import { spawn, spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { createDb, type DbClient } from '../../src/db/client';
import { advanceRelease, buildSnapshot, claimRelease, lockFaq } from '../../src/db/faq-releases';
import { eq, inArray } from 'drizzle-orm';
import { catalogBuilds, faqReleases } from '../../src/db/schema';
import { verifyFaqHtml } from '../../src/lib/faq-verification';
import { ROUTES } from '../../src/config/routes';

const args = process.argv.slice(2);
const local = args.includes('--local');
const watch = args.includes('--watch');

function run(entry: string, command: string, id: number | string) {
  if (command === 'deploy') {
    const check = spawnSync(process.execPath, ['--import', 'tsx', resolve('data/scripts/check-worker.ts')], {
      stdio: 'inherit', windowsHide: true,
    });
    if (check.status !== 0) throw new Error('Worker preflight failed');
  }
  const env: NodeJS.ProcessEnv = { ...process.env, CATALOG_BUILD_ID: String(id) };
  if (typeof id === 'number') env.FAQ_RELEASE_ID = String(id);
  else delete env.FAQ_RELEASE_ID;
  for (const key of Object.keys(env)) {
    if (key.startsWith('TEST_') || (command === 'build' && key === 'CLOUDFLARE_API_TOKEN')) {
      delete env[key];
    }
  }
  return new Promise<void>((done, reject) => {
    const child = spawn(process.execPath, [resolve('node_modules', entry), command], {
      env, stdio: 'inherit', windowsHide: true,
    });
    child.once('error', reject);
    child.once('close', code => code === 0 ? done() : reject(new Error(command + ' failed')));
  });
}

// One build can include multiple approved edits. Changes committed after
// this claim stay queued for the next build, including during deployment.
async function processCatalog(db: DbClient, site: URL | null) {
  const events = await db.transaction(async tx => {
    await lockFaq(tx);
    const [faq] = await tx.select().from(faqReleases)
      .where(inArray(faqReleases.state, ['building', 'deploying', 'queued'])).limit(1);
    const [active] = await tx.select().from(catalogBuilds).where(eq(catalogBuilds.state, 'building')).limit(1);
    if (faq || active) return [];
    return tx.update(catalogBuilds).set({ state: 'building', updatedAt: new Date() })
      .where(eq(catalogBuilds.state, 'queued')).returning({ id: catalogBuilds.eventId });
  });
  const build = events[0]?.id;
  if (!build) return false;
  const cli = '@opennextjs/cloudflare/dist/cli/index.js';
  let success = false;
  try {
    await run(local ? 'next/dist/bin/next' : cli, 'build', build);
    const html = await readFile('.next/server/app/index.html', 'utf8');
    const marker = 'name="catalog-build" content="' + build + '"';
    if (!html.includes(marker)) throw new Error('Catalog build was not refreshed');
    if (site) {
      await run(cli, 'deploy', build);
      for (let attempt = 0; attempt < 12; attempt++) {
        if (attempt) await delay(5000);
        const response = await fetch(site, {
          cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
        }).catch(() => null);
        if (response?.ok && (await response.text()).includes(marker)) {
          success = true;
          break;
        }
      }
      if (!success) throw new Error('Catalog deployment could not be verified');
    }
    success = true;
    console.info('Verified catalog build for', events.length, 'publication(s)');
    return true;
  } finally {
    await db.update(catalogBuilds).set({ state: success ? 'live' : 'failed', updatedAt: new Date() })
      .where(inArray(catalogBuilds.eventId, events.map(event => event.id)));
  }
}

async function processNext(db: DbClient, site: URL | null) {
  const id = await claimRelease(db);
  if (!id) return processCatalog(db, site);
  let failure: 'build' | 'deploy' | 'verify' = 'build';
  const cli = '@opennextjs/cloudflare/dist/cli/index.js';
  try {
    const snapshot = await buildSnapshot(db, id);
    if (!snapshot) throw new Error('Missing snapshot');
    await run(local ? 'next/dist/bin/next' : cli, 'build', id);
    const html = await readFile('.next/server/app/index.html', 'utf8');
    if (!verifyFaqHtml(html, id, snapshot.content)) throw new Error('Invalid homepage build');
    await advanceRelease(db, id, 'deploying');
    failure = 'deploy';
    if (site) {
      await run(cli, 'deploy', id);
      failure = 'verify';
      let verified = false;
      for (let attempt = 0; attempt < 12 && !verified; attempt++) {
        if (attempt) await delay(5000);
        try {
          const response = await fetch(site, {
            cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
          });
          verified = response.ok && verifyFaqHtml(await response.text(), id, snapshot.content);
        } catch {
          // A new Worker version may still be propagating.
        }
      }
      if (!verified) throw new Error('Homepage verification failed');
    }
    await advanceRelease(db, id, 'live');
    console.info('Verified FAQ release', id, local ? 'on isolated local build' : 'on public site');
    return true;
  } catch (error) {
    await advanceRelease(db, id, failure);
    throw error;
  }
}

async function main() {
  if (local === args.includes('--deploy') || args.some(arg => !['--deploy', '--local', '--watch'].includes(arg))) {
    throw new Error('Choose --local or --deploy, optionally with --watch');
  }
  const url = z.url().parse(process.env.DATABASE_URL);
  if (local && (url !== process.env.TEST_DATABASE_URL || new URL(url).hostname !== '127.0.0.1')) {
    throw new Error('Local rehearsal requires matching disposable loopback database URLs');
  }
  const site = local ? null : new URL(ROUTES.home, z.url().parse(process.env.NEXT_PUBLIC_SITE_URL));
  if (site && (site.protocol !== 'https:' || !process.env.CLOUDFLARE_API_TOKEN ||
    !process.env.CLOUDFLARE_ACCOUNT_ID || process.env.TEST_DATABASE_URL)) {
    throw new Error('Use an isolated production runner with HTTPS and Cloudflare credentials');
  }
  const db = createDb(url);
  try {
    do {
      try {
        const processed = await processNext(db, site);
        if (!processed && !watch) console.info('No queued release available');
      } catch (error) {
        if (!watch) throw error;
        console.error('FAQ runner failed. Inspect the release status and database connection.');
      }
      if (watch) await delay(15000);
    } while (watch);
  } finally {
    await db.$client.end();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'FAQ release failed');
  process.exitCode = 1;
});
