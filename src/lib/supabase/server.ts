import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { publicAuthConfig } from './config';

/** Route-handler client. Middleware marks session responses private and refreshes cookies upstream. */
export async function serverClient() {
  const store = await cookies();
  const { url, key } = publicAuthConfig();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(changes) {
        for (const { name, value, options } of changes) store.set(name, value, options);
      },
    },
  });
}
