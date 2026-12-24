/**
 * Centralized WCAG 2.2 AA semantic color, chart, and contrast utilities.
 *
 * Text & badge pairs target SC 1.4.3 (>= 4.5:1 normal text).
 * Control borders, progress bars, and chart series target SC 1.4.11 (>= 3.0:1).
 */

export const CONTRAST_CSS_VARS = {
  controlBorder: 'var(--site-control-border)',
  statusSuccessBg: 'var(--status-success-bg)',
  statusSuccessBgHover: 'var(--status-success-bg-hover)',
  statusSuccessText: 'var(--status-success-text)',
  statusSuccessFill: 'var(--status-success-fill)',
  statusDangerBg: 'var(--status-danger-bg)',
  statusDangerText: 'var(--status-danger-text)',
  chartBarMuted: 'var(--chart-bar-muted)',
} as const;

/**
 * Accessible 5-series donut palette where every slice achieves >= 3.0:1
 * against both light (#ffffff) and dark (#121f31) card surfaces (WCAG 2.2 SC 1.4.11).
 */
export const SUBJECT_DONUT_PALETTE = [
  '#2563eb',
  '#8b5cf6',
  '#16a34a',
  '#0284c7',
  '#b45309',
] as const;

/**
 * ScoreTrend latest bar color (#2563eb = Tailwind blue-600), >= 3.0:1 on
 * both light (#ffffff) and dark (#121f31) card surfaces.
 */
export const SCORE_TREND_LATEST_COLOR = '#2563eb' as const;

function parseHexChannel(hex: string, offset: number): number {
  const value = Number.parseInt(hex.slice(offset, offset + 2), 16);
  if (Number.isNaN(value)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return value / 255;
}

function linearizeSrgb(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}

/**
 * Computes WCAG 2.2 relative luminance for a 3- or 6-digit hex color.
 */
export function relativeLuminance(hex: string): number {
  const normalized = hex.trim().replace(/^#/, '');
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : normalized;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new Error(`Unsupported hex color format: ${hex}`);
  }
  const r = linearizeSrgb(parseHexChannel(full, 0));
  const g = linearizeSrgb(parseHexChannel(full, 2));
  const b = linearizeSrgb(parseHexChannel(full, 4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes WCAG 2.2 contrast ratio between two hex colors (range 1 to 21).
 */
export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
