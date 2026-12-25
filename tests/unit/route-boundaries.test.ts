import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AdminWorkspaceSkeleton,
  DashboardSkeleton,
  ExamHubSkeleton,
  HomeSkeleton,
  ResultSkeleton,
  ToolWorkspaceSkeleton,
} from '@/components/boundaries/RouteSkeletons';
import { ScopedErrorBoundary } from '@/components/boundaries/ScopedErrorBoundary';
import GlobalError from '@/app/global-error';
import { ROUTES } from '@/config/routes';
import { boundaryCopy, catalogCopy } from '@/lib/i18n';

const APP_DIR = path.join(process.cwd(), 'src/app');

function walkFiles(dir: string, filename: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, filename));
    } else if (entry.name === filename) {
      results.push(full);
    }
  }
  return results.sort();
}

function nearestAncestorFile(routeDir: string, filename: string): string | null {
  let current = routeDir;
  while (current.startsWith(APP_DIR)) {
    const candidate = path.join(current, filename);
    if (fs.existsSync(candidate)) return candidate;
    if (current === APP_DIR) break;
    current = path.dirname(current);
  }
  return null;
}

describe('Route loading and error boundary coverage audit', () => {
  it('covers all async page.tsx routes with an inherited loading.tsx boundary', () => {
    const allPages = walkFiles(APP_DIR, 'page.tsx');
    const asyncPages = allPages.filter((file) =>
      /export\s+default\s+async\s+function/.test(fs.readFileSync(file, 'utf8')),
    );

    expect(asyncPages.length).toBeGreaterThanOrEqual(40);

    const uncovered = asyncPages.filter((pageFile) => !nearestAncestorFile(path.dirname(pageFile), 'loading.tsx'));
    expect(uncovered).toEqual([]);
  });

  it('has dedicated loading.tsx files for every major async route group', () => {
    const requiredLoadingFiles = [
      'loading.tsx',
      'dashboard/loading.tsx',
      'result/loading.tsx',
      '[examSlug]/loading.tsx',
      'ssc-cgl/loading.tsx',
      'ssc-gd/loading.tsx',
      'rrb-ntpc-graduate/loading.tsx',
      'rrb-ntpc-undergraduate/loading.tsx',
      'daily-quiz/loading.tsx',
      'typing-tool/loading.tsx',
      'login/loading.tsx',
      'admin/loading.tsx',
    ];

    for (const rel of requiredLoadingFiles) {
      const full = path.join(APP_DIR, rel);
      expect(fs.existsSync(full), `missing ${rel}`).toBe(true);
      const src = fs.readFileSync(full, 'utf8');
      expect(src).not.toContain('ClsSafeAdSlot');
      expect(src).not.toContain('adsbygoogle');
    }
  });

  it('has scoped client error.tsx files for all required route segments plus global-error.tsx', () => {
    const requiredErrorFiles = [
      'error.tsx',
      'global-error.tsx',
      'dashboard/error.tsx',
      '[examSlug]/error.tsx',
      'ssc-cgl/error.tsx',
      'ssc-gd/error.tsx',
      'rrb-ntpc-graduate/error.tsx',
      'rrb-ntpc-undergraduate/error.tsx',
      'daily-quiz/error.tsx',
      'typing-tool/error.tsx',
      'result/error.tsx',
      'admin/error.tsx',
    ];

    for (const rel of requiredErrorFiles) {
      const full = path.join(APP_DIR, rel);
      expect(fs.existsSync(full), `missing ${rel}`).toBe(true);
      const src = fs.readFileSync(full, 'utf8');
      expect(src.startsWith("'use client';"), `${rel} must be a client component`).toBe(true);
      expect(src).not.toContain('error.stack');
      expect(src).not.toContain('error.message');
      expect(src).not.toContain('ClsSafeAdSlot');
      expect(src).not.toContain('adsbygoogle');
    }
  });

  it('has matching English and Hindi boundaryCopy keys with distinct non-empty values', () => {
    const enKeys = Object.keys(boundaryCopy.en).sort();
    const hiKeys = Object.keys(boundaryCopy.hi).sort();
    expect(hiKeys).toEqual(enKeys);

    for (const key of enKeys as Array<keyof typeof boundaryCopy.en>) {
      expect(boundaryCopy.en[key].trim().length).toBeGreaterThan(0);
      expect(boundaryCopy.hi[key].trim().length).toBeGreaterThan(0);
      expect(boundaryCopy.hi[key]).not.toBe(boundaryCopy.en[key]);
    }
  });
});

describe('Shared skeleton presets render accessible shell-preserving markup', () => {
  it('renders DashboardSkeleton with header, sidebar links, shimmer cards, and ARIA status', () => {
    const html = renderToStaticMarkup(createElement(DashboardSkeleton));
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('site-header');
    expect(html).toContain('href="/dashboard/tests');
    expect(html).toContain('href="/dashboard/bookmarks');
    expect(html).toContain('href="/dashboard/progress');
    expect(html).toContain('skeleton-shimmer');
    expect(html).not.toContain('Aarav Sharma');
    expect(html).not.toContain('adsbygoogle');
  });

  it('renders ExamHubSkeleton (default and NTPC) without ad slots', () => {
    const standardHtml = renderToStaticMarkup(createElement(ExamHubSkeleton));
    const ntpcHtml = renderToStaticMarkup(createElement(ExamHubSkeleton, { ntpc: true }));
    for (const html of [standardHtml, ntpcHtml]) {
      expect(html).toContain('role="status"');
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain('site-header');
      expect(html).toContain('site-card');
      expect(html).not.toContain('adsbygoogle');
    }
  });

  it('renders ToolWorkspaceSkeleton for quiz, typing, and login variants', () => {
    for (const variant of ['quiz', 'typing', 'login'] as const) {
      const html = renderToStaticMarkup(createElement(ToolWorkspaceSkeleton, { variant }));
      expect(html).toContain('role="status"');
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain('site-header');
      expect(html).toContain('skeleton-shimmer');
    }
  });

  it('renders AdminWorkspaceSkeleton and HomeSkeleton with ARIA status', () => {
    const adminHtml = renderToStaticMarkup(createElement(AdminWorkspaceSkeleton));
    expect(adminHtml).toContain('role="status"');
    expect(adminHtml).toContain('aria-busy="true"');
    expect(adminHtml).toContain('site-header');
    expect(adminHtml).toContain('skeleton-shimmer');

    const homeHtml = renderToStaticMarkup(createElement(HomeSkeleton));
    expect(homeHtml).toContain('role="status"');
    expect(homeHtml).toContain('aria-busy="true"');
    expect(homeHtml).toContain('hero-surface');
  });

  it('preserves result/loading.tsx accessibility and shell structure in ResultSkeleton', () => {
    const html = renderToStaticMarkup(createElement(ResultSkeleton));
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('site-header');
    expect(html).toContain(catalogCopy.loading);
  });
});

describe('ScopedErrorBoundary and GlobalError render accessible recovery UI', () => {
  const noop = () => {};

  it('renders ScopedErrorBoundary inside dashboard shell with sidebar, retry button, and alert role', () => {
    const html = renderToStaticMarkup(
      createElement(ScopedErrorBoundary, {
        reset: noop,
        shell: 'dashboard',
        section: 'dashboard',
        backHref: ROUTES.dashboard,
        backLabelEn: boundaryCopy.en.goDashboard,
        backLabelHi: boundaryCopy.hi.goDashboard,
      }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('site-header');
    expect(html).toContain('href="/dashboard/tests');
    expect(html).toContain(boundaryCopy.en.dashboardTitle);
    expect(html).toContain(boundaryCopy.en.retry);
    expect(html).toContain(`href="${ROUTES.home}"`);
  });

  it('renders Hindi copy when initialLang is hi', () => {
    const html = renderToStaticMarkup(
      createElement(ScopedErrorBoundary, {
        reset: noop,
        shell: 'hub',
        section: 'hub',
        backHref: ROUTES.sscCgl,
        backLabelEn: boundaryCopy.en.goExamHub,
        backLabelHi: boundaryCopy.hi.goExamHub,
        initialLang: 'hi',
      }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain(boundaryCopy.hi.hubTitle);
    expect(html).toContain(boundaryCopy.hi.retry);
    expect(html).toContain(boundaryCopy.hi.goExamHub);
  });

  it('renders GlobalError with valid html/body, role="alert", retry button, and no raw error leakage', () => {
    const secretError = new Error('postgres://internal:secret@db.internal:6543/prod');
    secretError.stack = 'Error: secret\n    at /srv/internal/db.ts:42:9';
    const html = renderToStaticMarkup(
      createElement(GlobalError, { error: secretError, reset: noop }),
    );
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<body');
    expect(html).toContain('role="alert"');
    expect(html).toContain(boundaryCopy.en.globalTitle);
    expect(html).toContain(boundaryCopy.en.retry);
    expect(html).toContain(`href="${ROUTES.home}"`);
    expect(html).not.toContain('postgres://');
    expect(html).not.toContain('/srv/internal/db.ts');
  });
});
