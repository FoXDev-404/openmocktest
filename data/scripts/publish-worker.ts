// The preflight stages the static cache, validates the package and runs Wrangler's dry run.
// Use the very same artifact without starting OpenNext's local Hyperdrive proxy.
import './check-worker';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const result = spawnSync(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'), 'deploy'], {
  windowsHide: true, stdio: 'inherit',
  env: { ...process.env, OPEN_NEXT_DEPLOY: 'true', WRANGLER_SEND_METRICS: 'false' },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
