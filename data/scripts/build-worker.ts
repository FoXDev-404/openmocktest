import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';

// Never reuse a catalog fetched during a local rehearsal in a release build.
const child = spawnSync(process.execPath, [
  resolve('node_modules/@opennextjs/cloudflare/dist/cli/index.js'), 'build', ...process.argv.slice(2),
], {
  env: { ...process.env, CATALOG_BUILD_ID: randomUUID() },
  windowsHide: true, stdio: 'inherit',
});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
