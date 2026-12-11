'use client';

import { createBrowserClient } from '@supabase/ssr';
import { publicAuthConfig } from './config';

export function browserClient() {
  const { url, key } = publicAuthConfig();
  return createBrowserClient(url, key, {
    auth: { experimental: { appendPkceFlowIdToRedirects: true } },
  });
}
