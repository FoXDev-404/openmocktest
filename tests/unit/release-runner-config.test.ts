import { expect, it } from 'vitest';
import { releaseRunnerConfig, runnerAccount, runnerSite } from '../../data/scripts/release-runner-config';

const valid = {
  NEXT_PUBLIC_SITE_URL: runnerSite,
  NEXT_PUBLIC_SUPABASE_URL: 'https://cybiipqdcehrmqvdicyu.supabase.co',
  DATABASE_URL: 'postgresql://postgres.cybiipqdcehrmqvdicyu:secret@aws-1-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require',
  CLOUDFLARE_ACCOUNT_ID: runnerAccount,
};

it('accepts only the explicitly pinned free Worker and production database', () => {
  expect(releaseRunnerConfig(valid).site).toBe(runnerSite);
  for (const [key, value] of [
    ['NEXT_PUBLIC_SITE_URL', 'https://other.workers.dev'],
    ['NEXT_PUBLIC_SUPABASE_URL', 'https://other.supabase.co'],
    ['DATABASE_URL', valid.DATABASE_URL.replace('cybiipqdcehrmqvdicyu', 'tiouvvaipovjjjqyzhjv')],
    ['CLOUDFLARE_ACCOUNT_ID', '0'.repeat(32)],
    ['TEST_DATABASE_URL', 'postgresql://test'],
  ] as const) {
    expect(() => releaseRunnerConfig({ ...valid, [key]: value })).toThrow(/verified project/);
  }
});
