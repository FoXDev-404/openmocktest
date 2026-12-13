import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export function createDb(databaseUrl: string) {
  const client = postgres(databaseUrl, {
    prepare: false,
    max: 1,
    fetch_types: false,
    connect_timeout: 5,
    idle_timeout: 5,
  });
  return drizzle(client, { schema });
}

export type DbClient = ReturnType<typeof createDb>;
