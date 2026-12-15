import type { Lang } from '@/types/domain';

export type NtpcTrack = 'graduate' | 'undergraduate';
export type NtpcStage = 'cbt1' | 'cbt2';

export const MONTHS_EN_LOWER = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
] as const;

const MONTH_NAME_TO_NUM = new Map<string, string>(
  MONTHS_EN_LOWER.map((name, idx) => [name, String(idx + 1).padStart(2, '0')]),
);

/**
 * Formats canonical URL PYQ slug: `cbt-{1|2}-{day}-{month}-{year}-shift-{n}`,
 * for example `cbt-1-27-march-2026-shift-2` or `cbt-1-7-august-2025-shift-1`.
 */
export function formatCanonicalPyqBaseSlug(
  stage: NtpcStage,
  dateIso: string,
  shiftNumber: number,
): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  const stageSlug = stage === 'cbt2' ? 'cbt-2' : 'cbt-1';
  if (!parts) return `${stageSlug}-${dateIso}-shift-${shiftNumber}`;
  const year = parts[1];
  const monthName = MONTHS_EN_LOWER[Number(parts[2]) - 1];
  const day = Number(parts[3]);
  if (!year || !monthName || Number.isNaN(day) || day <= 0) {
    return `${stageSlug}-${dateIso}-shift-${shiftNumber}`;
  }
  return `${stageSlug}-${day}-${monthName}-${year}-shift-${shiftNumber}`;
}

export type ParsedShiftRef = {
  track: NtpcTrack | null;
  stage: NtpcStage;
  dateIso: string;
  shiftNumber: number;
  canonicalBaseSlug: string;
  lang: Lang | null;
};

/**
 * Parses either canonical (`cbt-1-27-march-2026-shift-2`) or ISO DB/legacy
 * (`rrb-ntpc-graduate-2026-03-27-shift-2-en`, `undergraduate-2025-08-07-shift-1-hi`) shift slugs.
 */
export function parseNtpcShiftSlug(raw: string): ParsedShiftRef | null {
  let clean = raw.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  let lang: Lang | null = null;
  if (clean.endsWith('-hi')) {
    lang = 'hi';
    clean = clean.slice(0, -3);
  } else if (clean.endsWith('-en')) {
    lang = 'en';
    clean = clean.slice(0, -3);
  }

  let track: NtpcTrack | null = null;
  if (clean.startsWith('rrb-ntpc-undergraduate-') || clean.startsWith('undergraduate-')) {
    track = 'undergraduate';
    clean = clean.replace(/^rrb-ntpc-undergraduate-/, '').replace(/^undergraduate-/, '');
  } else if (clean.startsWith('rrb-ntpc-graduate-') || clean.startsWith('graduate-')) {
    track = 'graduate';
    clean = clean.replace(/^rrb-ntpc-graduate-/, '').replace(/^graduate-/, '');
  }

  const canonicalMatch = /^(cbt-[12])-(\d{1,2})-([a-z]+)-(\d{4})-shift-(\d+)$/.exec(clean);
  if (canonicalMatch) {
    const stage: NtpcStage = canonicalMatch[1] === 'cbt-2' ? 'cbt2' : 'cbt1';
    const dayNum = Number(canonicalMatch[2]);
    const monthCode = MONTH_NAME_TO_NUM.get(canonicalMatch[3] ?? '');
    const year = canonicalMatch[4] ?? '';
    const shiftNumber = Number(canonicalMatch[5] ?? '0');
    if (!monthCode || !year || Number.isNaN(dayNum) || dayNum < 1 || dayNum > 31 || shiftNumber <= 0) {
      return null;
    }
    const dateIso = `${year}-${monthCode}-${String(dayNum).padStart(2, '0')}`;
    return {
      track,
      stage,
      dateIso,
      shiftNumber,
      canonicalBaseSlug: formatCanonicalPyqBaseSlug(stage, dateIso, shiftNumber),
      lang,
    };
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})-shift-(\d+)(?:-(cbt-?[12]))?$/.exec(clean);
  if (isoMatch) {
    const year = isoMatch[1] ?? '';
    const month = isoMatch[2] ?? '';
    const day = isoMatch[3] ?? '';
    const shiftNumber = Number(isoMatch[4] ?? '0');
    const stage: NtpcStage = isoMatch[5]?.includes('2') ? 'cbt2' : 'cbt1';
    if (!year || !month || !day || shiftNumber <= 0) return null;
    const dateIso = `${year}-${month}-${day}`;
    return {
      track,
      stage,
      dateIso,
      shiftNumber,
      canonicalBaseSlug: formatCanonicalPyqBaseSlug(stage, dateIso, shiftNumber),
      lang,
    };
  }

  return null;
}

export function detectNtpcTrackFromSlug(slug: string): NtpcTrack {
  return slug.toLowerCase().includes('undergraduate') ? 'undergraduate' : 'graduate';
}

export function normalizeNtpcMockBaseSlug(slug: string): {
  baseSlug: string;
  langSuffix: Lang | null;
  track: NtpcTrack | null;
} {
  let clean = slug.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  let langSuffix: Lang | null = null;
  if (clean.endsWith('-hi')) {
    langSuffix = 'hi';
    clean = clean.slice(0, -3);
  } else if (clean.endsWith('-en')) {
    langSuffix = 'en';
    clean = clean.slice(0, -3);
  }

  let track: NtpcTrack | null = null;
  if (clean.includes('undergraduate')) track = 'undergraduate';
  else if (clean.includes('graduate')) track = 'graduate';

  const baseSlug = clean
    .replace(/^rrb-ntpc-undergraduate-/, '')
    .replace(/^rrb-ntpc-graduate-/, '')
    .replace(/^rrb-ntpc-/, '')
    .replace(/^undergraduate-/, '')
    .replace(/^graduate-/, '');

  return { baseSlug, langSuffix, track };
}
