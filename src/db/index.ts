import 'server-only';

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/** Create a client inside the request, then close `db.$client` when finished. */
export function getDb() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required to connect to Postgres.');

  const client = postgres(databaseUrl, { prepare: false, max: 1 });
  return drizzle(client, { schema });
}
