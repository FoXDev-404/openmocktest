export const PRACTICE_KEYS = ['practice:v1', 'practice:v2', 'practice:v3', 'practice:v4'] as const;
const EXAM_COUNT_KEYS = ['exam-counts:v1', 'exam-counts:v2', 'exam-counts:v3'] as const;
const CATALOG_VERSIONS = ['v1', 'v2', 'v3'] as const;
const CHAPTER_VERSIONS = ['v1', 'v2'] as const;
const PAGE_LAYOUT_KV_VERSION = 'v1';

export function pageLayoutKvKey(page: string): string {
  return `page-layout:${PAGE_LAYOUT_KV_VERSION}:${page}`;
}

/**
 * Every KV key that can hold exam catalog data for the given hub slugs.
 * Older versions are included so a rolling deploy can clear prior caches.
 */
export function catalogKvKeysToInvalidate(hubSlugs: readonly string[]): string[] {
  const slugs = new Set(hubSlugs);
  // The RRB NTPC track hubs share the base `rrb-ntpc` catalog row in the DB.
  if (slugs.has('rrb-ntpc-graduate') || slugs.has('rrb-ntpc-undergraduate')) {
    slugs.add('rrb-ntpc');
  }
  return [
    ...PRACTICE_KEYS,
    ...EXAM_COUNT_KEYS,
    ...[...slugs].flatMap((slug) => [
      ...CATALOG_VERSIONS.map((version) => `catalog:${version}:${slug}`),
      ...CHAPTER_VERSIONS.map((version) => `chapters:${version}:${slug}`),
    ]),
  ];
}
