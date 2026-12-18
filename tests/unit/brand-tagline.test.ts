import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ErrorPage from '@/app/error';
import NotFound from '@/app/not-found';
import { BrandLockup } from '@/components/BrandLockup';
import { HomeHeader } from '@/components/home/HomeHeader';
import { BRAND_TAGLINE, hubCopy } from '@/lib/i18n';

describe('header brand tagline', () => {
  it('sets BRAND_TAGLINE and hubCopy.text100FreeZeroOtp to Fast. Free. Real Exam Practice.', () => {
    expect(BRAND_TAGLINE).toBe('Fast. Free. Real Exam Practice.');
    expect(hubCopy.text100FreeZeroOtp).toBe('Fast. Free. Real Exam Practice.');
  });

  it('renders the updated tagline in HomeHeader, ErrorPage, and NotFound', () => {
    const home = renderToStaticMarkup(createElement(HomeHeader, { onOpenPalette: () => { } }));
    const error = renderToStaticMarkup(createElement(ErrorPage, { reset: () => { } }));
    const notFound = renderToStaticMarkup(createElement(NotFound));

    for (const html of [home, error, notFound]) {
      expect(html).toContain('Fast. Free. Real Exam Practice.');
      expect(html).not.toContain('100% Free • Zero OTP');
    }
  });

  it('omits the tagline span when BrandLockup has no tagline prop', () => {
    const compact = renderToStaticMarkup(createElement(BrandLockup, { size: 'compact' }));
    expect(compact).toContain('OpenMockTest');
    expect(compact).not.toContain('Fast. Free. Real Exam Practice.');
  });
});
