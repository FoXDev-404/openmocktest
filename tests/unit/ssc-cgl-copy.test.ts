import { describe, expect, it } from 'vitest';
import { getSscCglHubCopy, sscCglHubCopy } from '@/lib/ssc-cgl-copy';
import type { Lang } from '@/types/domain';

const LANGS: readonly Lang[] = ['en', 'hi'];

const NAV_TAB_IDS: readonly string[] = [
  'practice-papers',
  'exam-overview',
  'exam-pattern',
  'syllabus',
  'selection-process',
  'preparation-strategy',
  'faqs',
];

type StringLeaf = { path: string; text: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function collectStringLeaves(value: unknown, path = '', out: StringLeaf[] = []): StringLeaf[] {
  if (typeof value === 'string') {
    out.push({ path, text: value });
    return out;
  }
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    items.forEach((entry, index) => {
      collectStringLeaves(entry, `${path}[${index}]`, out);
    });
    return out;
  }
  if (isRecord(value)) {
    for (const [key, entry] of Object.entries(value)) {
      collectStringLeaves(entry, path ? `${path}.${key}` : key, out);
    }
  }
  return out;
}

describe('SSC CGL Tier 1 2025 hub copy', () => {
  it('provides both English and Hindi copy with identical key sets', () => {
    expect(Object.keys(sscCglHubCopy).sort()).toEqual(['en', 'hi']);
    expect(isRecord(sscCglHubCopy.en)).toBe(true);
    expect(isRecord(sscCglHubCopy.hi)).toBe(true);
    expect(Object.keys(sscCglHubCopy.hi).sort()).toEqual(Object.keys(sscCglHubCopy.en).sort());
  });

  it.each(LANGS)('keeps every repeated collection at its documented length (%s)', (lang) => {
    const copy = sscCglHubCopy[lang];
    expect(copy.chips).toHaveLength(4);
    expect(copy.highlights).toHaveLength(5);
    expect(copy.navTabs).toHaveLength(7);
    expect(copy.aboutRows).toHaveLength(7);
    expect(copy.patternCols).toHaveLength(3);
    expect(copy.patternRows).toHaveLength(5);
    expect(copy.selectionSteps).toHaveLength(5);
    expect(copy.strategyPoints).toHaveLength(5);
    expect(copy.faqs).toHaveLength(6);
  });

  it.each(LANGS)('has no empty string leaves anywhere in the copy (%s)', (lang) => {
    const leaves = collectStringLeaves(sscCglHubCopy[lang]);
    expect(leaves.length).toBeGreaterThan(100);
    for (const leaf of leaves) {
      expect(leaf.text.trim().length, `${lang}.${leaf.path} is empty`).toBeGreaterThan(0);
    }
  });

  it.each(LANGS)('lists the seven section nav tabs in order (%s)', (lang) => {
    expect(sscCglHubCopy[lang].navTabs.map((tab) => tab.id)).toEqual([...NAV_TAB_IDS]);
  });

  it.each(LANGS)('uses the SSC CGL Tier 1 2025 brand title (%s)', (lang) => {
    expect(sscCglHubCopy[lang].heroTitle).toBe('SSC CGL Tier 1 2025');
  });

  it.each(LANGS)('keeps the language toggle labels in their standard form (%s)', (lang) => {
    const copy = sscCglHubCopy[lang];
    expect(copy.langEn).toBe('English');
    expect(copy.langHi).toBe('हिन्दी');
  });

  it.each(LANGS)('states the verified Tier 1 pattern figures in highlights (%s)', (lang) => {
    const copy = sscCglHubCopy[lang];
    const highlightText = copy.highlights.map(([label, value]) => `${label} ${value}`).join(' | ');
    expect(highlightText).toContain('60');
    expect(highlightText).toContain('100');
    expect(highlightText).toContain('4');
  });

  it.each(LANGS)('links the official SSC website in aboutRows (%s)', (lang) => {
    const copy = sscCglHubCopy[lang];
    expect(copy.aboutRows.some(([, value]) => value === 'ssc.gov.in')).toBe(true);
  });

  it('translates the Hindi copy instead of duplicating the English strings', () => {
    const en = sscCglHubCopy.en;
    const hi = sscCglHubCopy.hi;
    expect(hi.authority).not.toBe(en.authority);
    expect(hi.heroSubtitle).not.toBe(en.heroSubtitle);
    expect(hi.heroDesc).not.toBe(en.heroDesc);
    expect(hi.attemptBtn).not.toBe(en.attemptBtn);
    expect(hi.aboutRows.map(([label]) => label)).not.toEqual(en.aboutRows.map(([label]) => label));
    expect(hi.patternRows.map(([section]) => section)).not.toEqual(
      en.patternRows.map(([section]) => section),
    );
  });

  it.each(LANGS)('lists four 25-question / 50-mark sections before the total row (%s)', (lang) => {
    const copy = sscCglHubCopy[lang];
    const sectionRows = copy.patternRows.slice(0, 4);
    for (const row of sectionRows) {
      expect(row[1]).toBe('25');
      expect(row[2]).toBe('50');
    }
  });

  it('ends the pattern table with the correct total row in both languages', () => {
    expect(sscCglHubCopy.en.patternRows[4]).toEqual(['Total', '100', '200']);
    expect(sscCglHubCopy.hi.patternRows[4]).toEqual(['कुल', '100', '200']);
  });

  it.each(LANGS)('spells out the Tier 1 scoring rule in the pattern note (%s)', (lang) => {
    const note = sscCglHubCopy[lang].patternNote;
    expect(note).toContain('+2');
    expect(note).toContain('−0.5');
  });

  it.each(LANGS)('contains no stale NTPC, Coming Soon, or TODO copy (%s)', (lang) => {
    const copy = sscCglHubCopy[lang];
    // The only honest mentions of "placeholder mocks" are the empty-state
    // description and the mock-availability FAQ answer, which both state that
    // zero placeholder mocks are listed.
    const allowedPlaceholderPaths = new Set(['mockEmptyDesc', 'faqs[4][1]']);
    for (const leaf of collectStringLeaves(copy)) {
      expect(leaf.text, `${lang}.${leaf.path}`).not.toContain('RRB NTPC');
      expect(leaf.text, `${lang}.${leaf.path}`).not.toContain('Coming Soon');
      expect(leaf.text, `${lang}.${leaf.path}`).not.toContain('TODO');
      if (!allowedPlaceholderPaths.has(leaf.path)) {
        expect(leaf.text.toLowerCase(), `${lang}.${leaf.path}`).not.toContain('placeholder mock');
      }
    }
    expect(copy.mockEmptyTitle).not.toContain('Coming Soon');
    expect(copy.mockEmptyTitle).not.toContain('RRB NTPC');
  });

  it('adds listing and detail copy with identical key sets in both languages', () => {
    expect(Object.keys(sscCglHubCopy.hi.listing).sort()).toEqual(
      Object.keys(sscCglHubCopy.en.listing).sort(),
    );
    expect(Object.keys(sscCglHubCopy.hi.detail).sort()).toEqual(
      Object.keys(sscCglHubCopy.en.detail).sort(),
    );
    expect(sscCglHubCopy.en.listing.pyqListHeading).toBe('Previous Year Questions (PYQs)');
    expect(sscCglHubCopy.en.listing.showingRange).toBe(
      'Showing {start}–{end} of {total} PYQs',
    );
    expect(sscCglHubCopy.hi.listing.pyqListHeading).toBe(
      'पिछले वर्षों के प्रश्न (PYQs)',
    );
    expect(sscCglHubCopy.en.detail.patternCols).toHaveLength(4);
    expect(sscCglHubCopy.hi.detail.patternCols).toHaveLength(4);
    expect(sscCglHubCopy.en.listing.pyqRowLabel).toContain('{year}');
    expect(sscCglHubCopy.en.listing.pyqRowLabel).toContain('SSC CGL');
  });

  it.each(LANGS)('keeps listing and detail copy free of empty strings (%s)', (lang) => {
    for (const section of ['listing', 'detail'] as const) {
      const leaves = collectStringLeaves(sscCglHubCopy[lang][section], section);
      expect(leaves.length).toBeGreaterThan(20);
      for (const leaf of leaves) {
        expect(leaf.text.trim().length, `${lang}.${leaf.path} is empty`).toBeGreaterThan(0);
      }
    }
  });

  it('returns the matching language object from getSscCglHubCopy', () => {
    expect(getSscCglHubCopy('en')).toBe(sscCglHubCopy.en);
    expect(getSscCglHubCopy('hi')).toBe(sscCglHubCopy.hi);
  });
});
