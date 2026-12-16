import { expect, test } from '@playwright/test';
import { ROUTES } from '../../src/config/routes';

test.describe('login page', () => {
  test('offers Google sign-in, a safe guest exit and no indexing', async ({ page }) => {
    await page.goto(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.dashboard)}`);

    await expect(page.locator('#login-panel')).toBeVisible();
    await expect(page.locator('#sign-in')).toBeVisible();
    await expect(page.locator('#login-title')).toHaveText('Sign In');
    await expect(page.locator('#login-cta-google')).toContainText('Google');
    await expect(page.locator('#login-cta-google')).toBeEnabled();
    await expect(page.locator('#login-guest')).toHaveAttribute('href', ROUTES.home);
    await expect(page.locator('#login-guest-note')).toBeVisible();

    const robots = page.locator('meta[name="robots"]');
    await expect(robots).toHaveAttribute('content', /noindex/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('stacks panel above card on a 360px screen without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.dashboard)}`);

    await expect(page.locator('#login-panel')).toBeVisible();
    await expect(page.locator('#sign-in')).toBeVisible();

    const panelY = (await page.locator('#login-panel').boundingBox())?.y ?? -1;
    const cardY = (await page.locator('#sign-in').boundingBox())?.y ?? -1;
    expect(panelY).toBeGreaterThanOrEqual(0);
    expect(panelY).toBeLessThan(cardY);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('translates the whole page to Hindi', async ({ page }) => {
    await page.goto(ROUTES.login);
    await page.locator('#lang-btn-hi').click();

    await expect(page.locator('#login-title')).toHaveText('साइन इन');
    await expect(page.locator('#login-panel')).toContainText('आपकी पूरी तैयारी, एक जगह।');
    await expect(page.locator('#login-guest')).toContainText('अतिथि के रूप में जारी रखें');
  });

  test('shows a recoverable alert after a failed sign-in', async ({ page }) => {
    await page.goto(`${ROUTES.login}?error=oauth`);
    await expect(page.locator('#login-error')).toContainText('Sign-in could not be completed');
    await expect(page.locator('#login-cta-google')).toBeEnabled();
  });

  test('renders a readable dark theme', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('omt:theme', 'dark'));
    await page.goto(ROUTES.login);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('#login-title')).toBeVisible();
    await expect(page.locator('#login-cta-google')).toBeVisible();
  });
});
