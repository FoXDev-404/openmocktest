import { describe, expect, it, vi } from 'vitest';
import { ROUTES } from '../../src/config/routes';
import { signedInRedirectTarget } from '../../src/app/login/session-redirect';

const signedIn = async () => ({ user: { id: 'user-1' } });
const signedOut = async () => ({ user: null });

describe('signedInRedirectTarget', () => {
  it('returns null for a signed-out visitor', async () => {
    expect(await signedInRedirectTarget(ROUTES.dashboard, signedOut)).toBeNull();
  });

  it('sends a signed-in visitor to the requested destination', async () => {
    expect(await signedInRedirectTarget(ROUTES.dashboard, signedIn)).toBe(ROUTES.dashboard);
    expect(await signedInRedirectTarget('/result/demo-slug/', signedIn)).toBe('/result/demo-slug/');
  });

  it('never redirects a signed-in visitor back to the login page', async () => {
    expect(await signedInRedirectTarget('/login/?next=%2Fdashboard%2F', signedIn)).toBe(ROUTES.home);
    expect(await signedInRedirectTarget('/login', signedIn)).toBe(ROUTES.home);
    expect(await signedInRedirectTarget('/login?error=oauth', signedIn)).toBe(ROUTES.home);
  });

  it('keeps the destination query string for a signed-in visitor', async () => {
    expect(await signedInRedirectTarget('/dashboard?tab=1', signedIn)).toBe('/dashboard?tab=1');
  });

  it('drops off-site destinations', async () => {
    expect(await signedInRedirectTarget('https://evil.example/', signedIn)).toBe(ROUTES.home);
    expect(await signedInRedirectTarget('//evil.example', signedIn)).toBe(ROUTES.home);
  });

  it('falls back to the dashboard when no destination was requested', async () => {
    expect(await signedInRedirectTarget(undefined, signedIn)).toBe(ROUTES.dashboard);
    expect(await signedInRedirectTarget('', signedIn)).toBe(ROUTES.dashboard);
    expect(await signedInRedirectTarget(['/dashboard/'], signedIn)).toBe(ROUTES.dashboard);
  });

  it('honours an explicit home destination', async () => {
    expect(await signedInRedirectTarget('/', signedIn)).toBe(ROUTES.home);
  });

  it('renders the page when the session lookup fails', async () => {
    const failing = vi.fn(async () => {
      throw new Error('auth unavailable');
    });
    expect(await signedInRedirectTarget(ROUTES.dashboard, failing)).toBeNull();
  });
});
