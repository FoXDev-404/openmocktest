import { spawnSync } from 'node:child_process';
import { cpSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { CACHE_DIR } from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { checkBudget, checkCatalog } from './worker-budget';

const config = z.object({
  name: z.literal('openmocktest'),
  workers_dev: z.literal(true),
  assets: z.object({ binding: z.literal('ASSETS'), directory: z.literal('.open-next/assets') }),
  vars: z.object({ NEXT_PUBLIC_SITE_URL: z.literal('https://openmocktest.rajpal010304.workers.dev') }),
  r2_buckets: z.never().optional(),
  routes: z.never().optional(),
  route: z.never().optional(),
}).parse(JSON.parse(readFileSync('wrangler.jsonc', 'utf8')));

const origin = config.vars.NEXT_PUBLIC_SITE_URL;
const html = readFileSync('.next/server/app/index.html', 'utf8');
if (!html.includes('rel="canonical" href="' + origin + '/"') || !html.includes('name="catalog-build"')) {
  throw new Error('Check homepage canonical and catalog build marker. Run npm run cf:build first.');
}
const manifest = z.object({ routes: z.record(z.string(), z.unknown()) })
  .parse(JSON.parse(readFileSync('.next/prerender-manifest.json', 'utf8')));
const catalog = checkCatalog(Object.keys(manifest.routes));
const assets = config.assets.directory;
if (readFileSync(join(assets, 'BUILD_ID'), 'utf8').trim() !== readFileSync('.next/BUILD_ID', 'utf8').trim()) {
  throw new Error('OpenNext assets and Next build do not match');
}

// Include the prerendered pages that OpenNext stages immediately before deployment.
const cache = join(assets, CACHE_DIR);
cpSync('.open-next/cache', cache, { recursive: true });
if (!readdirSync(join(cache, readFileSync('.next/BUILD_ID', 'utf8').trim())).length) {
  throw new Error('Static page cache missing');
}

let files = 0, largest = 0, diagrams = 0;
for (const entry of readdirSync(assets, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  files++;
  largest = Math.max(largest, statSync(join(entry.parentPath, entry.name)).size);
}
for (const entry of readdirSync('public/images', { recursive: true, encoding: 'utf8' })) {
  const file = join('images', entry);
  if (!statSync(join('public', file)).isFile()) continue;
  if (!readFileSync(join('public', file)).equals(readFileSync(join(assets, file)))) {
    throw new Error('Bundled diagram mismatch in ' + file);
  }
  diagrams++;
}
if (!diagrams) throw new Error('Missing bundled diagrams');

const run = spawnSync(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'), 'deploy', '--dry-run'], {
  windowsHide: true, encoding: 'utf8',
  // Use Wrangler directly on the existing package, without delegating back to OpenNext.
  env: { ...process.env, OPEN_NEXT_DEPLOY: 'true', WRANGLER_SEND_METRICS: 'false' },
});
if (run.error) throw run.error;
if (run.status !== 0) throw new Error('Wrangler dry run failed. Run npx wrangler deploy --dry-run for details.');
console.info(origin, checkBudget(files, largest, run.stdout), 'diagrams', diagrams);
console.table(catalog);
