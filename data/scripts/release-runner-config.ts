import { z } from 'zod';

export const runnerSite = 'https://openmocktest.rajpal010304.workers.dev';
export const runnerAccount = 'eb61e6e76705b5c32d9593abefefe2bf';
const databaseHost = 'aws-1-ap-south-1.pooler.supabase.com';
const projectRef = 'cybiipqdcehrmqvdicyu';

export function releaseRunnerConfig(env: Readonly<Record<string, string | undefined>>) {
  const site = z.url().safeParse(env.NEXT_PUBLIC_SITE_URL);
  const supabase = z.url().safeParse(env.NEXT_PUBLIC_SUPABASE_URL);
  const database = z.url().safeParse(env.DATABASE_URL);
  if (!site.success || !supabase.success || !database.success) {
    throw new Error('Production runner configuration does not match the verified project');
  }
  const siteUrl = new URL(site.data);
  const supabaseUrl = new URL(supabase.data);
  const databaseUrl = new URL(database.data);
  if (siteUrl.origin !== runnerSite ||
      supabaseUrl.hostname !== projectRef + '.supabase.co' ||
      databaseUrl.protocol !== 'postgresql:' || databaseUrl.hostname !== databaseHost ||
      databaseUrl.port !== '6543' || databaseUrl.username !== 'postgres.' + projectRef || !databaseUrl.password ||
      Object.keys(env).some(key => key.startsWith('TEST_')) ||
      !env.CLOUDFLARE_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID !== runnerAccount) {
    throw new Error('Production runner configuration does not match the verified project');
  }
  return { site: siteUrl.origin, database: databaseUrl.hostname, databaseUrl: databaseUrl.href };
}
