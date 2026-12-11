import 'server-only';

import { createDb } from './client';

/** Create a client inside the request, then close `db.$client` when finished. */
export function getDb() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required to connect to Postgres.');

  return createDb(databaseUrl);
}
