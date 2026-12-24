import 'server-only';

import { cache } from 'react';
import {
  buildNtpcPaperPreview,
  parseTrackMocks,
  parseTrackShifts,
  pickPaperTestForLang,
  pickRelatedShifts,
  resolveGraduateMockSlug,
  resolveGraduatePyqSlug,
  type GraduateMockItem,
  type GraduateShiftItem,
  type NtpcPaperPreview,
  type NtpcTrack,
} from '@/lib/ntpc-graduate';
import { getChapterDirectories, getExam, type ChapterDirectoryEntry } from '@/server/catalog';
import { getCachedPaperBySlug } from '@/server/papers';
import { readPublicPaper } from '@/server/public-paper-cache';
import type { Lang, PaperPayload } from '@/types/domain';

export type GraduateCatalogBundle = {
  track: NtpcTrack;
  shifts: GraduateShiftItem[];
  mocks: GraduateMockItem[];
  years: string[];
  chapters: ChapterDirectoryEntry[];
  featuredChapters: ChapterDirectoryEntry[];
};

export type GraduateDetailMeta =
  | {
      track: NtpcTrack;
      kind: 'pyq';
      item: GraduateShiftItem;
      requestedLang: Lang | null;
    }
  | {
      track: NtpcTrack;
      kind: 'mock';
      item: GraduateMockItem;
      requestedLang: Lang | null;
    };

export type GraduateDetailBundle =
  | {
      track: NtpcTrack;
      kind: 'pyq';
      item: GraduateShiftItem;
      requestedLang: Lang | null;
      initialPreview: NtpcPaperPreview | null;
      relatedShifts: GraduateShiftItem[];
      relatedMocks: GraduateMockItem[];
      featuredChapters: ChapterDirectoryEntry[];
    }
  | {
      track: NtpcTrack;
      kind: 'mock';
      item: GraduateMockItem;
      requestedLang: Lang | null;
      initialPreview: NtpcPaperPreview | null;
      relatedShifts: GraduateShiftItem[];
      relatedMocks: GraduateMockItem[];
      featuredChapters: ChapterDirectoryEntry[];
    };

export const loadTrackCatalogData = cache(async function loadTrackCatalogData(
  track: NtpcTrack,
): Promise<GraduateCatalogBundle> {
  // Run sequential queries over max:1 Supavisor connections.
  const catalog = await getExam('rrb-ntpc');
  const chapters = await getChapterDirectories('rrb-ntpc');
  const tests = catalog?.tests ?? [];

  const shifts = parseTrackShifts(tests, track);
  const mocks = parseTrackMocks(tests, track);
  const years = [...new Set(shifts.map((shift) => shift.year))].sort((a, b) => b.localeCompare(a));

  const preferredOrder = [
    'percentages',
    'time-and-work',
    'simple-and-compound-interest',
    'number-series',
    'coding-decoding',
    'constitutional-amendments',
    'indian-freedom-movement',
    'international-current-affairs',
    'acids-bases-and-salts',
  ];
  const bySlug = new Map(chapters.map((ch) => [ch.chapterSlug, ch]));
  const picked: ChapterDirectoryEntry[] = [];
  for (const slug of preferredOrder) {
    const entry = bySlug.get(slug);
    if (entry) picked.push(entry);
  }
  for (const ch of chapters) {
    if (picked.length >= 6) break;
    if (!picked.some((existing) => existing.chapterSlug === ch.chapterSlug)) {
      picked.push(ch);
    }
  }

  return {
    track,
    shifts,
    mocks,
    years,
    chapters,
    featuredChapters: picked.slice(0, 6),
  };
});

export async function loadGraduateCatalogData(): Promise<GraduateCatalogBundle> {
  return loadTrackCatalogData('graduate');
}

async function loadPublicPaperCached(slug: string): Promise<PaperPayload | null> {
  try {
    const cached = await readPublicPaper(slug);
    if (cached) return cached;
    return await getCachedPaperBySlug(slug);
  } catch {
    return null;
  }
}

export async function resolveTrackPaperDetailMeta(
  track: NtpcTrack,
  kind: 'pyq' | 'mock',
  rawSlug: string,
): Promise<GraduateDetailMeta | null> {
  const bundle = await loadTrackCatalogData(track);

  if (kind === 'pyq') {
    const resolved = resolveGraduatePyqSlug(bundle.shifts, rawSlug);
    if (!resolved) return null;
    return {
      track,
      kind: 'pyq',
      item: resolved.item,
      requestedLang: resolved.requestedLang,
    };
  }

  const resolved = resolveGraduateMockSlug(bundle.mocks, rawSlug);
  if (!resolved) return null;
  return {
    track,
    kind: 'mock',
    item: resolved.item,
    requestedLang: resolved.requestedLang,
  };
}

export async function loadTrackPaperDetailData(
  track: NtpcTrack,
  kind: 'pyq' | 'mock',
  rawSlug: string,
): Promise<GraduateDetailBundle | null> {
  const bundle = await loadTrackCatalogData(track);

  if (kind === 'pyq') {
    const resolved = resolveGraduatePyqSlug(bundle.shifts, rawSlug);
    if (!resolved) return null;
    const picked = pickPaperTestForLang(resolved.item, resolved.requestedLang ?? 'en');
    const paper = picked.test ? await loadPublicPaperCached(picked.test.slug) : null;
    const initialPreview = paper ? buildNtpcPaperPreview(paper, picked.resolvedLang) : null;
    return {
      track,
      kind: 'pyq',
      item: resolved.item,
      requestedLang: resolved.requestedLang,
      initialPreview,
      relatedShifts: pickRelatedShifts(bundle.shifts, resolved.item.baseSlug, 6),
      relatedMocks: bundle.mocks.slice(0, 4),
      featuredChapters: bundle.featuredChapters,
    };
  }

  const resolved = resolveGraduateMockSlug(bundle.mocks, rawSlug);
  if (!resolved) return null;
  const picked = pickPaperTestForLang(resolved.item, resolved.requestedLang ?? 'en');
  const paper = picked.test ? await loadPublicPaperCached(picked.test.slug) : null;
  const initialPreview = paper ? buildNtpcPaperPreview(paper, picked.resolvedLang) : null;

  return {
    track,
    kind: 'mock',
    item: resolved.item,
    requestedLang: resolved.requestedLang,
    initialPreview,
    relatedShifts: bundle.shifts.slice(0, 6),
    relatedMocks: bundle.mocks
      .filter((mock) => mock.baseSlug !== resolved.item.baseSlug)
      .slice(0, 6),
    featuredChapters: bundle.featuredChapters,
  };
}

export async function loadGraduatePaperDetailData(
  kind: 'pyq' | 'mock',
  rawSlug: string,
): Promise<GraduateDetailBundle | null> {
  return loadTrackPaperDetailData('graduate', kind, rawSlug);
}

export async function resolveTrackAttemptTarget(
  track: NtpcTrack,
  kind: 'pyq' | 'mock',
  rawSlug: string,
  queryLang: Lang | null,
): Promise<{
  item: GraduateShiftItem | GraduateMockItem;
  testSlug: string;
  alternateTestSlug: string | null;
  initialLang: Lang;
  canonicalSlug: string;
  titleEn: string;
  titleHi: string;
  totalQuestions: number;
  durationMin: number;
  marksCorrect: number;
  marksWrong: number;
} | null> {
  const bundle = await loadTrackCatalogData(track);
  const resolved =
    kind === 'pyq'
      ? resolveGraduatePyqSlug(bundle.shifts, rawSlug)
      : resolveGraduateMockSlug(bundle.mocks, rawSlug);
  if (!resolved) return null;

  const preferredLang = queryLang ?? resolved.requestedLang ?? 'en';
  const picked = pickPaperTestForLang(resolved.item, preferredLang);
  if (!picked.test) return null;

  const alternateTest = picked.resolvedLang === 'hi' ? resolved.item.enTest : resolved.item.hiTest;
  const alternateTestSlug =
    alternateTest && alternateTest.slug !== picked.test.slug ? alternateTest.slug : null;

  return {
    item: resolved.item,
    testSlug: picked.test.slug,
    alternateTestSlug,
    initialLang: picked.resolvedLang,
    canonicalSlug: resolved.item.baseSlug,
    titleEn: picked.test.titleEn,
    titleHi: picked.test.titleHi,
    totalQuestions: picked.test.totalQuestions,
    durationMin: Math.max(1, Math.round(picked.test.durationSec / 60)),
    marksCorrect: Number(picked.test.marksCorrect),
    marksWrong: Number(picked.test.marksWrong),
  };
}
