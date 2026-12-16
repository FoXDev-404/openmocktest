import { expect, test } from '@playwright/test';
import { ROUTES } from '../../src/config/routes';

test.describe('login page', () => {
  test('offers Google sign-in, a safe guest exit and no indexing', async ({ page }) => {
    await page.goto(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.dashboard)}`);

    await expect(page.locator('#login-panel')).toBeVisible();
    await expect(page.locator('#sign-in')).toBeVisible();
    await expect(page.locator('#login-title')).toHaveText('Sign in');
    await expect(page.locator('#login-cta-google')).toContainText('Sign in with Google');
    await expect(page.locator('#login-cta-google')).toBeEnabled();
    await expect(page.locator('#login-guest')).toHaveText('Continue as a guest');
    await expect(page.locator('#login-guest')).toHaveAttribute('href', ROUTES.home);
    await expect(page.locator('#login-guest-note')).toBeVisible();
    await expect(page.locator('#login-trust')).toContainText(
      'No OTP, no spam calls. Google sign-in only.',
    );

    const robots = page.locator('meta[name="robots"]');
    await expect(robots).toHaveAttribute('content', /noindex/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('stacks the card above the panel on a 360px screen without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.dashboard)}`);

    await expect(page.locator('#login-panel')).toBeVisible();
    await expect(page.locator('#sign-in')).toBeVisible();

    const panelY = (await page.locator('#login-panel').boundingBox())?.y ?? -1;
    const cardY = (await page.locator('#sign-in').boundingBox())?.y ?? -1;
    expect(cardY).toBeGreaterThanOrEqual(0);
    expect(cardY).toBeLessThan(panelY);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('translates the whole page to Hindi at 360px without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.dashboard)}`);
    await page.locator('#lang-btn-hi').click();

    await expect(page.locator('#login-title')).toHaveText('साइन इन');
    await expect(page.locator('#sign-in')).toContainText('अपना टेस्ट इतिहास और बुकमार्क सहेजें।');
    await expect(page.locator('#login-panel')).toContainText('आपकी पूरी तैयारी, एक जगह।');
    await expect(page.locator('#login-panel')).toContainText('साइन इन करना वैकल्पिक है।');
    for (const benefit of [
      'सेव किया गया टेस्ट रिकॉर्ड',
      'गेस्ट टेस्ट आपके अकाउंट में सिंक होते हैं',
      'दोबारा प्रयास की तुलना',
      'अपने नोट्स के साथ बुकमार्क',
    ]) {
      await expect(page.locator('#login-panel')).toContainText(benefit);
    }
    await expect(page.locator('#login-trust')).toContainText(
      'बिना OTP, बिना स्पैम कॉल। सिर्फ़ Google साइन-इन।',
    );
    await expect(page.locator('#login-guest')).toContainText('अतिथि के रूप में जारी रखें');
    await expect(page.locator('#login-guest')).toHaveAttribute('href', ROUTES.home);
    await expect(page.locator('#login-guest-note')).toContainText(
      'साइन इन करने तक गेस्ट स्कोर इसी डिवाइस पर रहते हैं।',
    );

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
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

    const brightness = await page.locator('#login-title').evaluate((el) => {
      const parts = getComputedStyle(el).color.match(/\d+/g) ?? [];
      const [r = 0, g = 0, b = 0] = parts.map(Number);
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    });
    expect(brightness).toBeGreaterThan(0.7);
  });
});
