import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Explorer } from '@/components/hub/Explorer';
import type { CatalogTest } from '@/server/catalog';
import { sscGdPaperStaticParams } from '@/server/static-params';
import sitemap from '@/app/sitemap';

const mocks = vi.hoisted(() => ({
  gdShifts: [] as { baseSlug: string }[],
  counts: {} as Record<string, { mocks: number; pyqs: number; drills: number; shifts: number; uniqueDrills: number }>,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/server/ntpc-graduate', () => ({
  loadTrackCatalogData: async () => ({ shifts: [], mocks: [] }),
}));
vi.mock('@/server/ssc-cgl-hub', () => ({
  loadSscCglHubData: async () => ({ shifts: [], sections: [] }),
}));
vi.mock('@/server/ssc-gd-hub', () => ({
  loadSscGdHubData: async () => ({ shifts: mocks.gdShifts, sections: [] }),
}));
vi.mock('@/server/catalog', () => ({
  getChapterDirectories: async () => [],
  getExamPublishedCounts: async () => mocks.counts,
}));

beforeEach(() => {
  mocks.gdShifts = [
    { baseSlug: '2026-04-27-shift-2' },
    { baseSlug: '2026-05-10-shift-1' },
  ];
  mocks.counts = {
    'ssc-gd': { mocks: 0, pyqs: 4, drills: 0, shifts: 2, uniqueDrills: 0 },
  };
});

describe('SSC GD static params, sitemap, and Explorer grouping', () => {
  it('emits canonical base slugs for prerendering', async () => {
    const params = await sscGdPaperStaticParams();
    expect(params).toEqual([
      { slug: '2026-04-27-shift-2' },
      { slug: '2026-05-10-shift-1' },
    ]);
  });

  it('includes /ssc-gd/, /ssc-gd/pyq/, and canonical shift detail URLs in sitemap', async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => new URL(entry.url).pathname);
    expect(urls).toContain('/ssc-gd/');
    expect(urls).toContain('/ssc-gd/pyq/');
    expect(urls).toContain('/ssc-gd/pyq/2026-04-27-shift-2/');
    expect(urls).toContain('/ssc-gd/pyq/2026-05-10-shift-1/');
    expect(urls.filter((url) => url === '/ssc-gd/pyq/')).toHaveLength(1);
    expect(urls.some((url) => url.includes('/attempt/'))).toBe(false);
  });

  it('recognizes ssc-gd shift slugs in generic Explorer grouped shift mode', () => {
    const tests: CatalogTest[] = [
      {
        examSlug: 'ssc-gd',
        slug: 'ssc-gd-2026-05-10-shift-1-en',
        setSlug: '2026-05-10-shift-1-en',
        kind: 'pyq_shift',
        titleEn: 'SSC GD Constable 2026 - English',
        titleHi: 'SSC GD कांस्टेबल 2026 - अंग्रेज़ी',
        totalQuestions: 80,
        totalMarks: '160.00',
        durationSec: 3600,
        marksCorrect: '2.00',
        marksWrong: '0.2500000000',
        isFree: true,
      },
      {
        examSlug: 'ssc-gd',
        slug: 'ssc-gd-2026-05-10-shift-1-hi',
        setSlug: '2026-05-10-shift-1-hi',
        kind: 'pyq_shift',
        titleEn: 'SSC GD Constable 2026 - Hindi',
        titleHi: 'SSC GD कांस्टेबल 2026 - हिन्दी',
        totalQuestions: 80,
        totalMarks: '160.00',
        durationSec: 3600,
        marksCorrect: '2.00',
        marksWrong: '0.2500000000',
        isFree: true,
      },
    ];
    const html = renderToStaticMarkup(createElement(Explorer, { tests, examName: 'SSC GD Constable' }));
    expect(html).toContain('1 / 1 shifts');
    expect(html).toContain('10 May 2026 • Shift 1');
    expect(html).toContain('/ssc-gd/pyq/2026-05-10-shift-1/attempt/?lang=en');
    expect(html).toContain('/ssc-gd/pyq/2026-05-10-shift-1/attempt/?lang=hi');
  });
});
