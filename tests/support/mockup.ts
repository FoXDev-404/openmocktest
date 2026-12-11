import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';

export const DESIGN_ORIGIN = process.env.DESIGN_ORIGIN ?? 'http://127.0.0.1:3100';
export const APP_ORIGIN = process.env.APP_ORIGIN ?? 'http://127.0.0.1:3000';

let compiledCss: string | null = null;

function loadCompiledCss(): string {
  if (compiledCss !== null) return compiledCss;
  const file = path.join(process.cwd(), 'design', '.compiled.css');
  if (!fs.existsSync(file)) {
    throw new Error('design/.compiled.css is missing. Run `npm run design:css` first.');
  }
  compiledCss = fs.readFileSync(file, 'utf8');
  return compiledCss;
}

/**
 * Opens a mockup with the Play CDN request fulfilled by the locally compiled
 * Tailwind 3.4 stylesheet, so it renders offline exactly like the CDN does.
 */
export async function openMockup(page: Page, mockup: string): Promise<void> {
  const css = loadCompiledCss();
  const shim = [
    'window.tailwind = window.tailwind || {};',
    '(function () {',
    '  var style = document.createElement("style");',
    '  style.setAttribute("data-design-compiled", "true");',
    '  style.textContent = ' + JSON.stringify(css) + ';',
    '  document.head.appendChild(style);',
    '})();',
  ].join('\n');

  await page.route(/^https:\/\/cdn\.tailwindcss\.com(?:\/.*)?$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/javascript; charset=utf-8',
      body: shim,
    }),
  );

  await page.goto(`${DESIGN_ORIGIN}/${mockup.replace(/^\/+/, '')}`, {
    waitUntil: 'load',
  });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

export function normalizeText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

const ROUTE_REWRITES: Record<string, string> = {
  '/typing-test': '/typing-tool/',
  '/typing-test/': '/typing-tool/',
  '/about-us': '/about/',
  '/about-us/': '/about/',
  '/ssc-gd/full-practice-set-1': '/ssc-gd/mock-test/full-practice-set-1/',
  '/ssc-gd/full-practice-set-1/': '/ssc-gd/mock-test/full-practice-set-1/',
};

function canonicalPath(pathname: string): string {
  const withSlash = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return ROUTE_REWRITES[withSlash] ?? withSlash;
}

/**
 * A stable comparison key for a mockup/app href after route reconciliation:
 * internal links compare path + hash, external links compare origin + path
 * (query strings such as UTM parameters are intentionally ignored).
 */
export function hrefKey(rawHref: string, pageOrigin: string): string | null {
  const raw = rawHref.trim();
  if (!raw || raw === '#') return null;
  if (raw.startsWith('#')) return raw;

  try {
    const url = new URL(raw, pageOrigin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.origin === pageOrigin) {
      return `${canonicalPath(url.pathname)}${url.hash}`;
    }
    return `${url.origin}${url.pathname}`;
  } catch {
    return null;
  }
}
