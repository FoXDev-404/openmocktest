import { and, isNotNull, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';

export const verifiedGoogle = and(
  isNotNull(authUsers.emailConfirmedAt),
  sql`auth.users.raw_app_meta_data ->> 'provider' = 'google'`,
);
