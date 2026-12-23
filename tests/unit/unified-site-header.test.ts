import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GraduatePageChrome } from '@/components/graduate/GraduatePageChrome';
import { HomeHeader } from '@/components/home/HomeHeader';
import { HubHeader } from '@/components/hub/HubShell';
import { ResultHeader } from '@/components/ResultHeader';
import { SiteHeader } from '@/components/SiteHeader';
import { SITE_NAV } from '@/config/exams';
import { ROUTES } from '@/config/routes';
import { resolveUserDisplayName, userInitials } from '@/hooks/useAuthUser';

const mockPathname = vi.hoisted(() => ({ value: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.value,
  useRouter: () => ({ push: vi.fn() }),
}));

function hrefPattern(path: string): RegExp {
  const escaped = path.replace(/\/$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`href="${escaped || '\\/'}\\/?"`);
}

describe('unified SiteHeader and shared auth/command palette shell', () => {
  it('renders standardized SITE_NAV links, Search trigger, and Sign In with next path when signed out', () => {
    mockPathname.value = '/mock-tests/';
    const html = renderToStaticMarkup(createElement(SiteHeader));

    for (const item of SITE_NAV) {
      expect(html).toMatch(hrefPattern(item.href));
    }
    expect(html).toContain('id="openCmdPaletteBtn"');
    expect(html).toContain('id="mobileSearchTrigger"');
    expect(html).toContain('id="mobile-menu-btn"');
    expect(html).toContain('id="cmdPaletteModal"');
    expect(html).toMatch(/href="\/login\/?\?next=%2Fmock-tests%2F"/);
    expect(html).toContain('aria-current="page"');
  });

  it('hides Sign In on /login/ route', () => {
    mockPathname.value = '/login/';
    const html = renderToStaticMarkup(createElement(SiteHeader));
    expect(html).not.toContain('data-i18n="navSignIn"');
  });

  it('renders user initials pill linked to /dashboard/ when signed in', () => {
    mockPathname.value = '/rrb-ntpc-graduate/';
    const html = renderToStaticMarkup(
      createElement(SiteHeader, { userName: 'Aarav Sharma' }),
    );
    expect(html).toMatch(hrefPattern(ROUTES.dashboard));
    expect(html).toContain('>AS<');
    expect(html).toContain('Aarav Sharma');
    expect(html).not.toContain('data-i18n="navSignIn"');
  });

  it('shows Sign In CTA on GraduatePageChrome exam hubs when signed out', () => {
    mockPathname.value = '/rrb-ntpc-graduate/';
    const html = renderToStaticMarkup(
      createElement(
        GraduatePageChrome,
        { lang: 'en', onLanguageChange: () => {} } as unknown as Parameters<typeof GraduatePageChrome>[0],
        createElement('div', null, 'Hub content'),
      ),
    );
    expect(html).toContain('id="openCmdPaletteBtn"');
    expect(html).toMatch(/href="\/login\/?\?next=%2Frrb-ntpc-graduate%2F"/);
  });

  it('HubHeader uses shared CommandPalette without duplicate #cmd-modal', () => {
    mockPathname.value = '/mock-tests/';
    const html = renderToStaticMarkup(createElement(HubHeader));
    expect(html).toContain('id="cmdPaletteModal"');
    expect(html).not.toContain('id="cmd-modal"');
    expect(html).toContain('id="openCmdPaletteBtn"');
    expect(html).toContain('id="nav-start-cbt"');
  });

  it('HomeHeader and ResultHeader delegate to the unified SiteHeader shell', () => {
    mockPathname.value = '/';
    const homeHtml = renderToStaticMarkup(createElement(HomeHeader));
    expect(homeHtml).toContain('id="openCmdPaletteBtn"');
    expect(homeHtml).toContain('id="mobile-menu-btn"');
    expect(homeHtml).toMatch(hrefPattern(ROUTES.mockTests));

    const resultHtml = renderToStaticMarkup(
      createElement(ResultHeader, {
        lang: 'en',
        onLanguageChange: () => {},
        signInHref: '/login/?next=%2Fresult%2Fdemo%2F',
        userName: 'Priya Verma',
      }),
    );
    expect(resultHtml).toContain('id="openCmdPaletteBtn"');
    expect(resultHtml).toContain('id="lang-btn-en"');
    expect(resultHtml).toContain('id="lang-btn-hi"');
    expect(resultHtml).toContain('>PV<');
    expect(resultHtml).toMatch(hrefPattern(ROUTES.dashboard));
  });

  it('computes initials and display names accurately', () => {
    expect(userInitials('Aarav Sharma')).toBe('AS');
    expect(userInitials('Meera')).toBe('ME');
    expect(userInitials('   ')).toBe('U');
    expect(
      resolveUserDisplayName({
        user_metadata: { full_name: 'Aarav Sharma' },
        email: 'aarav@example.com',
      } as unknown as Parameters<typeof resolveUserDisplayName>[0]),
    ).toBe('Aarav Sharma');
    expect(
      resolveUserDisplayName({
        user_metadata: {},
        email: 'student@example.com',
      } as unknown as Parameters<typeof resolveUserDisplayName>[0]),
    ).toBe('student@example.com');
  });

  it('keeps .site-brand-mark visible below 400px and 360px in theme.css', () => {
    const themeCss = readFileSync(join(process.cwd(), 'src/app/theme.css'), 'utf8');
    expect(themeCss).not.toMatch(/\.site-brand-mark\s*\{\s*display\s*:\s*none/);
  });
});
