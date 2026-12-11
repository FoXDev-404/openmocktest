import { describe, expect, it } from 'vitest';
import { buildUtm } from '@/lib/utm';

describe('buildUtm', () => {
  it('appends non-empty UTM params to a clean canonical URL', () => {
    const out = buildUtm('https://openmocktest.com/ssc-gd/mock-test/full-practice-set-1/', {
      source: 'whatsapp',
      medium: 'score_share',
      campaign: 'ssc_gd_set_1',
    });

    expect(out).toBe(
      'https://openmocktest.com/ssc-gd/mock-test/full-practice-set-1/?utm_source=whatsapp&utm_medium=score_share&utm_campaign=ssc_gd_set_1',
    );
  });

  it('preserves existing query parameters and hash fragments', () => {
    const out = buildUtm('https://www.youtube.com/watch?v=abc123&t=42s#chapter-2', {
      source: 'openmocktest',
      medium: 'result_loop',
      campaign: 'ssc_gd_set_1',
      content: 'hero',
    });

    const parsed = new URL(out);
    expect(parsed.searchParams.get('v')).toBe('abc123');
    expect(parsed.searchParams.get('t')).toBe('42s');
    expect(parsed.searchParams.get('utm_source')).toBe('openmocktest');
    expect(parsed.searchParams.get('utm_medium')).toBe('result_loop');
    expect(parsed.searchParams.get('utm_campaign')).toBe('ssc_gd_set_1');
    expect(parsed.searchParams.get('utm_content')).toBe('hero');
    expect(parsed.hash).toBe('#chapter-2');
  });

  it('encodes special characters and skips empty or undefined values', () => {
    const out = buildUtm('https://openmocktest.com/ssc-gd/mock-test/set-1/', {
      source: 'fb group',
      medium: 'a&b=c',
      campaign: '',
      content: undefined,
    });

    expect(out).toContain('utm_source=fb+group');
    expect(out).toContain('utm_medium=a%26b%3Dc');
    expect(out).not.toContain('utm_campaign=');
    expect(out).not.toContain('utm_content=');
  });

  it('keeps relative paths relative while preserving hash fragments', () => {
    const out = buildUtm('/ssc-gd/mock-test/full-practice-set-1/#summary', {
      source: 'telegram',
      medium: 'channel_post',
    });

    expect(out).toBe(
      '/ssc-gd/mock-test/full-practice-set-1/?utm_source=telegram&utm_medium=channel_post#summary',
    );
  });
});
