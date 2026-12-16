import { describe, expect, it } from 'vitest';
import { ROUTES } from '../../src/config/routes';
import { guestHrefFor } from '../../src/lib/login';

describe('guestHrefFor', () => {
  it('keeps a public destination', () => {
    expect(guestHrefFor('/rrb-ntpc-graduate/pyq/')).toBe('/rrb-ntpc-graduate/pyq/');
  });

  it('never sends a guest to a protected dashboard route', () => {
    expect(guestHrefFor(ROUTES.dashboard)).toBe(ROUTES.home);
    expect(guestHrefFor('/dashboard/settings/?tab=profile')).toBe(ROUTES.home);
  });

  it('never sends a guest back to the login page', () => {
    expect(guestHrefFor('/login/?next=%2Fdashboard%2F')).toBe(ROUTES.home);
  });

  it('guards the bare and query-string forms of protected routes', () => {
    expect(guestHrefFor('/dashboard')).toBe(ROUTES.home);
    expect(guestHrefFor('/dashboard?tab=x')).toBe(ROUTES.home);
    expect(guestHrefFor('/login')).toBe(ROUTES.home);
    expect(guestHrefFor('/login?error=oauth')).toBe(ROUTES.home);
  });

  it('does not treat a lookalike prefix as protected', () => {
    expect(guestHrefFor('/login-help/')).toBe('/login-help/');
    expect(guestHrefFor('/dashboard-notes/')).toBe('/dashboard-notes/');
  });

  it('falls back to home for off-site and malformed values', () => {
    expect(guestHrefFor('https://evil.example/')).toBe(ROUTES.home);
    expect(guestHrefFor('//evil.example')).toBe(ROUTES.home);
    expect(guestHrefFor(undefined)).toBe(ROUTES.home);
  });
});
