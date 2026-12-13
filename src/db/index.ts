import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { createDb } from './client';

declare global {
  interface CloudflareEnv {
    HYPERDRIVE?: { connectionString: string };
  }
}

function workerDatabaseUrl() {
  try {
    return getCloudflareContext().env.HYPERDRIVE?.connectionString;
  } catch {
    // Plain Next.js and build-time rendering have no Worker request context.
    return undefined;
  }
}

/** Returns true when either Hyperdrive or DATABASE_URL is available in this runtime. */
export function hasDatabaseConfig(): boolean {
  return Boolean(workerDatabaseUrl() ?? process.env.DATABASE_URL);
}

/** Create a client inside the request, then close `db.$client` when finished. */
export function getDb() {
  const databaseUrl = workerDatabaseUrl() ?? process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Configure Hyperdrive or DATABASE_URL to connect to Postgres.');

  return createDb(databaseUrl);
}
