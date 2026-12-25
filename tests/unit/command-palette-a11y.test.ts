import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CommandPalette } from '@/components/CommandPalette';
import { SiteHeader } from '@/components/SiteHeader';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn() }),
}));

const ROOT = process.cwd();

describe('header search, command palette, and focus accessibility fixes', () => {
  it('aligns #openCmdPaletteBtn accessible name with visible text and preserves sr-only span in theme.css', () => {
    const html = renderToStaticMarkup(createElement(SiteHeader));
    const btnMatch = html.match(/<button[^>]*id="openCmdPaletteBtn"[^>]*>[\s\S]*?<\/button>/);
    expect(btnMatch).not.toBeNull();
    const buttonHtml = btnMatch![0];

    expect(buttonHtml).not.toContain('aria-label=');
    expect(buttonHtml).toContain('aria-keyshortcuts="Control+K"');
    expect(buttonHtml).toContain('<span class="sr-only min-[1120px]:not-sr-only">Search</span>');
    expect(buttonHtml).toContain('<kbd>Ctrl K</kbd>');
    expect(buttonHtml).not.toContain('<kbd aria-hidden="true">Ctrl K</kbd>');

    const themeCss = readFileSync(join(ROOT, 'src/app/theme.css'), 'utf8');
    expect(themeCss).not.toMatch(/\.site-header-search\s+span\s*\{\s*display\s*:\s*none/);
    expect(themeCss).toContain('[class~="bg-blue-50/90"]');
  });

  it('uses high-contrast text, tabindex=-1 on options, visible focus on input, and sibling status region in CommandPalette', () => {
    const html = renderToStaticMarkup(
      createElement(CommandPalette, { open: true, onClose: () => {} }),
    );

    const inputMatch = html.match(/<input[^>]*id="cmdPaletteInput"[^>]*>/);
    expect(inputMatch).not.toBeNull();
    expect(inputMatch![0]).not.toContain('outline-none');

    const closeMatch = html.match(/<button[^>]*id="closeCmdPaletteBtn"[^>]*>/);
    expect(closeMatch).not.toBeNull();
    expect(closeMatch![0]).toContain('text-slate-700');
    expect(closeMatch![0]).not.toContain('text-slate-500');

    // Every option link inside role="listbox" has tabindex="-1" and darkened subtitle
    const optionMatches = html.match(/<a[^>]*role="option"[^>]*>/g) ?? [];
    expect(optionMatches.length).toBeGreaterThan(0);
    for (const optionTag of optionMatches) {
      expect(optionTag).toContain('tabindex="-1"');
    }

    // Sibling persistent status region outside role="listbox"
    const listboxIndex = html.indexOf('id="cmdPaletteResults"');
    const statusIndex = html.indexOf('id="cmdPaletteStatus"');
    expect(listboxIndex).toBeGreaterThan(-1);
    expect(statusIndex).toBeGreaterThan(listboxIndex);
    const statusTag = html.match(/<div[^>]*id="cmdPaletteStatus"[^>]*>/);
    expect(statusTag).not.toBeNull();
    expect(statusTag![0]).toContain('role="status"');
    expect(statusTag![0]).toContain('aria-live="polite"');
    expect(statusTag![0]).toContain('aria-atomic="true"');

    // Subtitles and footer hints use slate-600 instead of slate-500
    const paletteSource = readFileSync(join(ROOT, 'src/components/CommandPalette.tsx'), 'utf8');
    expect(paletteSource).not.toContain('text-slate-500');
  });

  it('excludes tabindex="-1" from links and form controls in focus-trap.ts', () => {
    const focusTrapSource = readFileSync(join(ROOT, 'src/lib/focus-trap.ts'), 'utf8');
    expect(focusTrapSource).toContain('a[href]:not([tabindex="-1"])');
    expect(focusTrapSource).toContain('button:not([disabled]):not([tabindex="-1"])');
    expect(focusTrapSource).toContain('input:not([disabled]):not([tabindex="-1"])');
    expect(focusTrapSource).toContain('select:not([disabled]):not([tabindex="-1"])');
    expect(focusTrapSource).toContain('textarea:not([disabled]):not([tabindex="-1"])');
  });

  it('includes [tabindex] in global :focus-visible rule and removes outline-none from programmatic focus targets', () => {
    const globalsCss = readFileSync(join(ROOT, 'src/app/globals.css'), 'utf8');
    expect(globalsCss).toMatch(/:where\([^)]*\[tabindex\][^)]*\):focus-visible/);

    const cbtSource = readFileSync(
      join(ROOT, 'src/components/cbt/CbtRunnerOverlay.tsx'),
      'utf8',
    );
    const cbtMatch = cbtSource.match(/id="cbt-q-text"[\s\S]*?className="([^"]+)"/);
    expect(cbtMatch).not.toBeNull();
    expect(cbtMatch![1]).not.toContain('outline-none');

    const loginSource = readFileSync(join(ROOT, 'src/app/login/LoginForm.tsx'), 'utf8');
    const loginMatch = loginSource.match(/id="login-error"[\s\S]*?className="([^"]+)"/);
    expect(loginMatch).not.toBeNull();
    expect(loginMatch![1]).not.toContain('outline-none');

    const bookmarkSource = readFileSync(
      join(ROOT, 'src/components/dashboard/BookmarkDialog.tsx'),
      'utf8',
    );
    const bookmarkMatch = bookmarkSource.match(
      /id="bookmark-dialog-title"[\s\S]*?className="([^"]+)"/,
    );
    expect(bookmarkMatch).not.toBeNull();
    expect(bookmarkMatch![1]).not.toContain('outline-none');
  });
});
