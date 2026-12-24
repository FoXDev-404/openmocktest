import { describe, expect, it } from 'vitest';
import { catalogKvKeysToInvalidate, pageLayoutKvKey } from '@/lib/cache-keys';

describe('page layout KV cache keys', () => {
  it('versions page layout keys by page name', () => {
    expect(pageLayoutKvKey('dashboard')).toBe('page-layout:v1:dashboard');
    expect(pageLayoutKvKey('hub:ssc-cgl')).toBe('page-layout:v1:hub:ssc-cgl');
  });
});

describe('catalog KV cache invalidation keys', () => {
  it('covers every current catalog cache version', () => {
    const keys = catalogKvKeysToInvalidate(['ssc-cgl']);
    expect(keys).toContain('practice:v3');
    expect(keys).toContain('practice:v4');
    expect(keys).toContain('exam-counts:v3');
    expect(keys).toContain('catalog:v3:ssc-cgl');
    expect(keys).toContain('chapters:v2:ssc-cgl');
  });

  it('keeps older versions so rolling deploys can clear prior caches', () => {
    const keys = catalogKvKeysToInvalidate(['ssc-cgl']);
    expect(keys).toContain('practice:v1');
    expect(keys).toContain('practice:v2');
    expect(keys).toContain('exam-counts:v1');
    expect(keys).toContain('exam-counts:v2');
    expect(keys).toContain('catalog:v1:ssc-cgl');
    expect(keys).toContain('catalog:v2:ssc-cgl');
    expect(keys).toContain('chapters:v1:ssc-cgl');
  });

  it('includes the shared rrb-ntpc base catalog for the NTPC track hubs', () => {
    const keys = catalogKvKeysToInvalidate(['rrb-ntpc-graduate', 'ssc-cgl']);
    expect(keys).toContain('catalog:v3:rrb-ntpc');
    expect(keys).toContain('chapters:v2:rrb-ntpc');
    expect(keys).toContain('catalog:v3:rrb-ntpc-graduate');
  });

  it('deduplicates hub slugs', () => {
    const keys = catalogKvKeysToInvalidate(['ssc-cgl', 'ssc-cgl']);
    expect(keys.filter((key) => key === 'catalog:v3:ssc-cgl')).toHaveLength(1);
    expect(keys.filter((key) => key === 'practice:v3')).toHaveLength(1);
  });
});
