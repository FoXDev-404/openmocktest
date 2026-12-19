import 'server-only';
import { loadTrackCatalogData } from '@/server/ntpc-graduate';
import { getChapterDirectories } from '@/server/catalog';
import { loadSscCglHubData } from '@/server/ssc-cgl-hub';
import { loadSscGdHubData } from '@/server/ssc-gd-hub';
import type { NtpcTrack } from '@/lib/ntpc-slugs';

/**
 * Prerender inputs for the NTPC paper detail routes.
 *
 * These pages are rendered once at build time so Workers Static Assets can
 * serve them through cache interception instead of the NextServer. A rendered
 * request costs 40-96 ms of CPU and is killed by the Workers Free 10 ms budget;
 * an intercepted one costs 3.9-4.9 ms. See
 * qa-audit/evidence/wave0/cpu-lab-results.md.
 *
 * The catalog exposes one entry per shift card (both languages together), so
 * this emits 24 graduate and 57 undergraduate slugs rather than one per paper.
 *
 * Only canonical base slugs are emitted. Non-canonical variants (a stray
 * `-en`/`-hi` suffix) still resolve through `dynamicParams`, which is where
 * `NtpcTrackDetailPageView` redirects them permanent.
 */
export async function ntpcPaperStaticParams(
  track: NtpcTrack,
  kind: 'pyq' | 'mock',
): Promise<Array<{ slug: string }>> {
  const bundle = await loadTrackCatalogData(track);
  const items = kind === 'pyq' ? bundle.shifts : bundle.mocks;
  return items.map((item) => ({ slug: item.baseSlug }));
}

/**
 * Prerender inputs for the NTPC chapter drill routes.
 *
 * Both NTPC tracks resolve to the same catalog exam, so the same chapter slugs
 * are prerendered once per track route. Note the argument is the catalog exam
 * slug, not the track: `getChapterDirectories` validates against the catalog
 * slug list, so passing `'graduate'` silently yields an empty list.
 */
export async function ntpcChapterStaticParams(): Promise<Array<{ chapterSlug: string }>> {
  const chapters = await getChapterDirectories('rrb-ntpc');
  return chapters.map((chapter) => ({ chapterSlug: chapter.chapterSlug }));
}

export async function sscCglPaperStaticParams(): Promise<Array<{ slug: string }>> {
  const { shifts } = await loadSscCglHubData();
  return shifts.map(({ baseSlug }) => ({ slug: baseSlug }));
}

export async function sscGdPaperStaticParams(): Promise<Array<{ slug: string }>> {
  const { shifts } = await loadSscGdHubData();
  return shifts.map(({ baseSlug }) => ({ slug: baseSlug }));
}
