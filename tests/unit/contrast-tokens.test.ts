import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SCORE_TREND_LATEST_COLOR,
  SUBJECT_DONUT_PALETTE,
  contrastRatio,
} from '@/lib/contrast-tokens';

const ROOT = process.cwd();
const GLOBALS_CSS = fs.readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
const THEME_CSS = fs.readFileSync(path.join(ROOT, 'src/app/theme.css'), 'utf8');
const STUDY_CSS = fs.readFileSync(path.join(ROOT, 'src/components/home/study.css'), 'utf8');

function extractCssVars(css: string, selectorPattern: RegExp): Record<string, string> {
  const match = css.match(selectorPattern);
  if (!match?.[1]) {
    throw new Error(`Could not locate CSS block matching ${selectorPattern}`);
  }
  const vars: Record<string, string> = {};
  for (const decl of match[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    const name = decl[1];
    const value = decl[2];
    if (name && value) {
      vars[name] = value.trim();
    }
  }
  return vars;
}

function resolveColor(
  tokenName: string,
  primary: Record<string, string>,
  fallback: Record<string, string> = {},
): string {
  let raw = primary[tokenName] ?? fallback[tokenName];
  if (!raw) {
    throw new Error(`Missing CSS custom property: ${tokenName}`);
  }
  const refMatch = raw.match(/^var\((--[a-z0-9-]+)\)$/i);
  if (refMatch?.[1]) {
    raw = resolveColor(refMatch[1], primary, fallback);
  }
  return raw;
}

const LIGHT_VARS = {
  ...extractCssVars(THEME_CSS, /:root\s*\{([^}]+)\}/),
  ...extractCssVars(GLOBALS_CSS, /:root\s*\{([^}]+)\}/),
};

const DARK_VARS = extractCssVars(THEME_CSS, /html\[data-theme="dark"\]\s*\{([^}]+)\}/);

describe('WCAG 2.2 AA semantic color and border tokens', () => {
  it('defines all required semantic tokens in light (:root) and dark (html[data-theme="dark"]) themes', () => {
    const required = [
      '--site-control-border',
      '--status-success-bg',
      '--status-success-bg-hover',
      '--status-success-text',
      '--status-success-fill',
      '--status-danger-bg',
      '--status-danger-text',
      '--chart-bar-muted',
    ] as const;

    for (const token of required) {
      expect(LIGHT_VARS[token], `light ${token}`).toMatch(/^#[0-9a-f]{3,6}$/i);
      expect(DARK_VARS[token], `dark ${token}`).toMatch(/^#[0-9a-f]{3,6}$/i);
    }
  });

  it('meets WCAG 2.2 SC 1.4.3 (>= 4.5:1) for all light-mode text and solid badge pairs', () => {
    const white = '#ffffff';
    const surface = resolveColor('--site-surface', LIGHT_VARS);
    const canvas = resolveColor('--site-canvas', LIGHT_VARS);
    const rose100 = '#ffe4e6';

    const pairs: Array<{ label: string; fg: string; bg: string }> = [
      { label: 'white on --status-success-bg', fg: white, bg: resolveColor('--status-success-bg', LIGHT_VARS) },
      { label: 'white on --status-success-bg-hover', fg: white, bg: resolveColor('--status-success-bg-hover', LIGHT_VARS) },
      { label: '--status-success-text on --site-surface', fg: resolveColor('--status-success-text', LIGHT_VARS), bg: surface },
      { label: '--status-success-text on --site-canvas', fg: resolveColor('--status-success-text', LIGHT_VARS), bg: canvas },
      { label: 'white on --status-danger-bg', fg: white, bg: resolveColor('--status-danger-bg', LIGHT_VARS) },
      { label: '--status-danger-text on --site-surface', fg: resolveColor('--status-danger-text', LIGHT_VARS), bg: surface },
      { label: '--status-danger-text on bg-rose-100', fg: resolveColor('--status-danger-text', LIGHT_VARS), bg: rose100 },
    ];

    for (const pair of pairs) {
      const ratio = contrastRatio(pair.fg, pair.bg);
      expect(ratio, `${pair.label} (${pair.fg} on ${pair.bg}) = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('meets WCAG 2.2 SC 1.4.3 (>= 4.5:1) for all dark-mode text and solid badge pairs', () => {
    const white = '#ffffff';
    const darkCard = resolveColor('--study-card', DARK_VARS, LIGHT_VARS);
    const darkBg = resolveColor('--study-bg', DARK_VARS, LIGHT_VARS);
    const darkRoseSurface = '#401f33';

    const pairs: Array<{ label: string; fg: string; bg: string }> = [
      { label: 'white on dark --status-success-bg', fg: white, bg: resolveColor('--status-success-bg', DARK_VARS) },
      { label: 'white on dark --status-success-bg-hover', fg: white, bg: resolveColor('--status-success-bg-hover', DARK_VARS) },
      { label: 'dark --status-success-text on --study-card', fg: resolveColor('--status-success-text', DARK_VARS), bg: darkCard },
      { label: 'dark --status-success-text on --study-bg', fg: resolveColor('--status-success-text', DARK_VARS), bg: darkBg },
      { label: 'white on dark --status-danger-bg', fg: white, bg: resolveColor('--status-danger-bg', DARK_VARS) },
      { label: 'dark --status-danger-text on --study-card', fg: resolveColor('--status-danger-text', DARK_VARS), bg: darkCard },
      { label: 'dark --status-danger-text on dark rose-100 (#401f33)', fg: resolveColor('--status-danger-text', DARK_VARS), bg: darkRoseSurface },
    ];

    for (const pair of pairs) {
      const ratio = contrastRatio(pair.fg, pair.bg);
      expect(ratio, `${pair.label} (${pair.fg} on ${pair.bg}) = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('meets WCAG 2.2 SC 1.4.11 (>= 3.0:1) for control borders, progress fills, and chart bars in light and dark modes', () => {
    const lightSurface = resolveColor('--site-surface', LIGHT_VARS);
    const lightCanvas = resolveColor('--site-canvas', LIGHT_VARS);
    const lightTrack100 = '#f1f5f9';
    const lightTrack200 = '#e2e8f0';

    const darkCard = resolveColor('--study-card', DARK_VARS, LIGHT_VARS);
    const darkBg = resolveColor('--study-bg', DARK_VARS, LIGHT_VARS);
    const darkTrack100 = '#1d2e44';
    const darkTrack200 = '#30435d';

    const pairs: Array<{ label: string; fg: string; bg: string }> = [
      // Control borders
      { label: 'light --site-control-border on --site-surface', fg: resolveColor('--site-control-border', LIGHT_VARS), bg: lightSurface },
      { label: 'light --site-control-border on --site-canvas', fg: resolveColor('--site-control-border', LIGHT_VARS), bg: lightCanvas },
      { label: 'dark --site-control-border on --study-card', fg: resolveColor('--site-control-border', DARK_VARS), bg: darkCard },
      { label: 'dark --site-control-border on --study-bg', fg: resolveColor('--site-control-border', DARK_VARS), bg: darkBg },
      // Progress bar fills
      { label: 'light --status-success-fill on bg-slate-100', fg: resolveColor('--status-success-fill', LIGHT_VARS), bg: lightTrack100 },
      { label: 'light --status-success-fill on bg-slate-200', fg: resolveColor('--status-success-fill', LIGHT_VARS), bg: lightTrack200 },
      { label: 'dark --status-success-fill on dark slate-100', fg: resolveColor('--status-success-fill', DARK_VARS), bg: darkTrack100 },
      { label: 'dark --status-success-fill on dark slate-200', fg: resolveColor('--status-success-fill', DARK_VARS), bg: darkTrack200 },
      // ScoreTrend bars
      { label: 'light --chart-bar-muted on --site-surface', fg: resolveColor('--chart-bar-muted', LIGHT_VARS), bg: lightSurface },
      { label: 'dark --chart-bar-muted on --study-card', fg: resolveColor('--chart-bar-muted', DARK_VARS), bg: darkCard },
      { label: 'ScoreTrend latest bar on light surface', fg: SCORE_TREND_LATEST_COLOR, bg: lightSurface },
      { label: 'ScoreTrend latest bar on dark card', fg: SCORE_TREND_LATEST_COLOR, bg: darkCard },
    ];

    for (const pair of pairs) {
      const ratio = contrastRatio(pair.fg, pair.bg);
      expect(ratio, `${pair.label} (${pair.fg} on ${pair.bg}) = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
    }
  });

  it('meets WCAG 2.2 SC 1.4.11 (>= 3.0:1) for every SubjectDonut palette series in both themes', () => {
    const lightSurface = resolveColor('--site-surface', LIGHT_VARS);
    const darkCard = resolveColor('--study-card', DARK_VARS, LIGHT_VARS);

    expect(SUBJECT_DONUT_PALETTE.length).toBe(5);
    for (const color of SUBJECT_DONUT_PALETTE) {
      const lightRatio = contrastRatio(color, lightSurface);
      const darkRatio = contrastRatio(color, darkCard);
      expect(lightRatio, `donut ${color} on light ${lightSurface} = ${lightRatio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
      expect(darkRatio, `donut ${color} on dark ${darkCard} = ${darkRatio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
    }
  });

  it('wires --site-control-border into shared field, secondary button, study search, and dark form controls', () => {
    expect(GLOBALS_CSS).toMatch(/\.site-button-secondary\s*\{[^}]*var\(--site-control-border\)/);
    expect(GLOBALS_CSS).toMatch(/\.site-field\s*\{[^}]*var\(--site-control-border\)/);
    expect(STUDY_CSS).toMatch(/\.study-search\s*\{[^}]*var\(--site-control-border\)/);
    expect(THEME_CSS).toMatch(/html\[data-theme="dark"\]\s*:is\(select,\s*input,\s*textarea\)\s*\{[^}]*border-color:\s*var\(--site-control-border\)/);
  });
});
