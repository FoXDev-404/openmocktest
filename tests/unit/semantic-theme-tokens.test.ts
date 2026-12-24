import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '@/lib/contrast-tokens';
import tailwindConfig from '../../tailwind.config';

const ROOT = process.cwd();
const GLOBALS_CSS = fs.readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
const THEME_CSS = fs.readFileSync(path.join(ROOT, 'src/app/theme.css'), 'utf8');
const STUDY_CSS = fs.readFileSync(path.join(ROOT, 'src/components/home/study.css'), 'utf8');
const GRADUATE_CSS = fs.readFileSync(path.join(ROOT, 'src/components/graduate/graduate.css'), 'utf8');
const REVISION_CSS = fs.readFileSync(path.join(ROOT, 'src/app/revision/revision.css'), 'utf8');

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

function parseHexRgb(hex: string): [number, number, number] {
  const normalized = hex.trim().replace(/^#/, '');
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : normalized;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Resolves a CSS color value (hex or rgba()) into an opaque hex color,
 * compositing alpha values over the given backdrop hex color.
 */
function resolveOpaqueHex(value: string, backdropHex: string): string {
  const trimmed = value.trim();
  if (/^#[0-9a-f]{3,6}$/i.test(trimmed)) {
    return trimmed;
  }
  const rgbaMatch = trimmed.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([0-9.]+)\s*)?\)$/i,
  );
  if (rgbaMatch) {
    const r = Number(rgbaMatch[1]);
    const g = Number(rgbaMatch[2]);
    const b = Number(rgbaMatch[3]);
    const a = rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1;
    const [br, bg, bb] = parseHexRgb(backdropHex);
    return toHex(r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a));
  }
  throw new Error(`Unsupported color value: ${value}`);
}

const LIGHT_VARS = extractCssVars(GLOBALS_CSS, /:root\s*\{([^}]+)\}/);
const DARK_VARS = extractCssVars(THEME_CSS, /html\[data-theme="dark"\]\s*\{([^}]+)\}/);

describe('Consolidated semantic theme tokens', () => {
  it('defines all canonical --site-* tokens in globals.css :root and overrides them in theme.css dark mode', () => {
    const requiredTokens = [
      '--site-canvas',
      '--site-surface',
      '--site-surface-translucent',
      '--site-surface-hover',
      '--site-ink',
      '--site-muted',
      '--site-link',
      '--site-border',
      '--site-control-border',
      '--site-subtle-border',
      '--site-success-surface',
      '--site-success-surface-hover',
      '--site-success-border',
      '--site-success-text',
      '--site-success-ink',
      '--site-danger-surface',
      '--site-danger-surface-hover',
      '--site-danger-border',
      '--site-danger-text',
      '--site-review-surface',
      '--site-review-surface-hover',
      '--site-review-border',
      '--site-review-text',
      '--site-info-surface',
      '--site-info-surface-hover',
      '--site-info-border',
      '--site-info-text',
    ] as const;

    for (const token of requiredTokens) {
      expect(LIGHT_VARS[token], `light ${token}`).toBeTruthy();
      expect(DARK_VARS[token], `dark ${token}`).toBeTruthy();
    }
  });

  it('meets WCAG 2.2 AA (>= 4.5:1) contrast for all five migrated surfaces in light and dark modes (default and hover)', () => {
    const lightSurface = resolveOpaqueHex(LIGHT_VARS['--site-surface']!, '#ffffff');
    const lightTabTrack = '#f1f5f9';
    const lightSuccessBg = resolveOpaqueHex(LIGHT_VARS['--site-success-surface']!, lightSurface);
    const lightHoverBg = resolveOpaqueHex(LIGHT_VARS['--site-surface-hover']!, lightTabTrack);

    const darkSurface = resolveOpaqueHex(DARK_VARS['--site-surface']!, '#0a1321');
    const darkTabTrack = '#1d2e44';
    const darkSuccessBg = resolveOpaqueHex(DARK_VARS['--site-success-surface']!, darkSurface);
    const darkHoverBg = resolveOpaqueHex(DARK_VARS['--site-surface-hover']!, darkTabTrack);

    const pairs: Array<{ label: string; fg: string; bg: string }> = [
      // ReportSolutionsTab: correct-answer panel
      { label: 'light success-text on success-surface', fg: LIGHT_VARS['--site-success-text']!, bg: lightSuccessBg },
      { label: 'light success-ink on success-surface', fg: LIGHT_VARS['--site-success-ink']!, bg: lightSuccessBg },
      { label: 'dark success-text on success-surface', fg: DARK_VARS['--site-success-text']!, bg: darkSuccessBg },
      { label: 'dark success-ink on success-surface', fg: DARK_VARS['--site-success-ink']!, bg: darkSuccessBg },
      // ProfileSettings: active + inactive tabs (default and hover)
      { label: 'light active tab link on surface', fg: LIGHT_VARS['--site-link']!, bg: lightSurface },
      { label: 'light inactive tab muted on track', fg: LIGHT_VARS['--site-muted']!, bg: lightTabTrack },
      { label: 'light inactive tab hover ink on surface-hover', fg: LIGHT_VARS['--site-ink']!, bg: lightHoverBg },
      { label: 'dark active tab link on surface', fg: DARK_VARS['--site-link']!, bg: darkSurface },
      { label: 'dark inactive tab muted on track', fg: DARK_VARS['--site-muted']!, bg: darkTabTrack },
      { label: 'dark inactive tab hover ink on surface-hover', fg: DARK_VARS['--site-ink']!, bg: darkHoverBg },
      // BookmarkDialog: Remove bookmark button (default and hover)
      { label: 'light danger-text on surface', fg: LIGHT_VARS['--site-danger-text']!, bg: lightSurface },
      { label: 'light danger-text on danger-surface-hover', fg: LIGHT_VARS['--site-danger-text']!, bg: LIGHT_VARS['--site-danger-surface-hover']! },
      { label: 'dark danger-text on surface', fg: DARK_VARS['--site-danger-text']!, bg: darkSurface },
      { label: 'dark danger-text on danger-surface-hover', fg: DARK_VARS['--site-danger-text']!, bg: DARK_VARS['--site-danger-surface-hover']! },
      // CbtRunnerOverlay: Mark for Review & Next button (default and hover)
      { label: 'light review-text on review-surface', fg: LIGHT_VARS['--site-review-text']!, bg: LIGHT_VARS['--site-review-surface']! },
      { label: 'light review-text on review-surface-hover', fg: LIGHT_VARS['--site-review-text']!, bg: LIGHT_VARS['--site-review-surface-hover']! },
      { label: 'dark review-text on review-surface', fg: DARK_VARS['--site-review-text']!, bg: DARK_VARS['--site-review-surface']! },
      { label: 'dark review-text on review-surface-hover', fg: DARK_VARS['--site-review-text']!, bg: DARK_VARS['--site-review-surface-hover']! },
      // Info semantic surface (default and hover)
      { label: 'light info-text on info-surface', fg: LIGHT_VARS['--site-info-text']!, bg: LIGHT_VARS['--site-info-surface']! },
      { label: 'light info-text on info-surface-hover', fg: LIGHT_VARS['--site-info-text']!, bg: LIGHT_VARS['--site-info-surface-hover']! },
      { label: 'dark info-text on info-surface', fg: DARK_VARS['--site-info-text']!, bg: DARK_VARS['--site-info-surface']! },
      { label: 'dark info-text on info-surface-hover', fg: DARK_VARS['--site-info-text']!, bg: DARK_VARS['--site-info-surface-hover']! },
    ];

    for (const pair of pairs) {
      const ratio = contrastRatio(pair.fg, pair.bg);
      expect(ratio, `${pair.label} (${pair.fg} on ${pair.bg}) = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps only one screen body rule in globals.css using semantic CSS variables', () => {
    // Strip @media print blocks before counting screen body rules
    const withoutPrint = GLOBALS_CSS.replace(/@media\s+print\s*\{[\s\S]*?\n\}/g, '');
    const bodyMatches = [...withoutPrint.matchAll(/(?:^|\n)body\s*\{([^}]+)\}/g)];
    expect(bodyMatches).toHaveLength(1);
    const bodyBlock = bodyMatches[0]?.[1] ?? '';
    expect(bodyBlock).toContain('var(--site-canvas)');
    expect(bodyBlock).toContain('var(--site-ink)');
  });

  it('uses only the unified --site-* prefix in study.css, graduate.css, and revision.css', () => {
    expect(STUDY_CSS).not.toContain('--study-');
    expect(GRADUATE_CSS).not.toContain('--study-');
    expect(REVISION_CSS).not.toContain('--study-');
  });

  it('configures selector-based dark mode in tailwind.config.ts', () => {
    expect(tailwindConfig.darkMode).toEqual(['selector', '[data-theme="dark"]']);
  });

  it('removes uncovered light-only Tailwind utilities from the five migrated components', () => {
    const checks: Array<{ file: string; forbidden: string }> = [
      { file: 'src/components/dashboard/ReportSolutionsTab.tsx', forbidden: 'bg-emerald-50/60' },
      { file: 'src/components/dashboard/ProfileSettings.tsx', forbidden: 'hover:bg-white/70' },
      { file: 'src/app/result/loading.tsx', forbidden: 'bg-white/80' },
      { file: 'src/components/dashboard/BookmarkDialog.tsx', forbidden: 'hover:bg-rose-50' },
      { file: 'src/components/cbt/CbtRunnerOverlay.tsx', forbidden: 'hover:bg-violet-100' },
    ];
    for (const { file, forbidden } of checks) {
      const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
      expect(source, `${file} should not contain ${forbidden}`).not.toContain(forbidden);
    }
  });
});
