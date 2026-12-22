import { API_ROUTES, ROUTES } from '../../src/config/routes';
import { expect, test } from '@playwright/test';

test('contact fields are rendered before browser JavaScript runs', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    await page.goto('/contact/');
    await expect(page.locator('#question-report-form')).toBeVisible();
    await expect(page.getByLabel('Question Number')).toBeVisible();
    await expect(page.getByText('Loading error report form...')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('guest report preview detaches stale IDs and works without clipboard access', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.setViewportSize({ width: 390, height: 844 });
  const id = 'c161b5a4-9870-42e0-a682-0dbfe2ae9c53';
  await page.goto('/contact/?exam=rrb-ntpc&paper=rrb-ntpc-graduate-2026-03-16-shift-1-hi&q=7&lang=hi&qid=' + id);
  const form = page.locator('#question-report-form');
  const preview = form.getByLabel('Report preview');
  await expect(preview).toHaveValue(new RegExp(id));
  await form.getByLabel('Issue Type').selectOption('Duplicate Option');
  await form.getByLabel('What looks wrong').fill('दो विकल्प एक जैसे हैं');
  await expect(preview).toHaveValue(/Duplicate Option\nDetails: दो विकल्प एक जैसे हैं/);
  await form.getByRole('button', { name: 'Copy Report Summary' }).click();
  await expect(form.getByRole('status')).toContainText('copy it manually');
  await form.getByLabel('Question Number').fill('8');
  await expect(preview).not.toHaveValue(new RegExp(id));
  await expect(preview).toHaveValue(/Question #: 8/);
  await form.getByLabel('Question Number').fill('0');
  await form.getByRole('button', { name: 'Copy Report Summary' }).click();
  await expect(form.getByRole('status')).toContainText('between 1 and 9999');
  await expect(preview).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a guest can retry a report without sending stale question IDs', async ({ page }) => {
  const payloads: unknown[] = [];
  await page.route('**' + API_ROUTES.questionReports, async route => {
    payloads.push(route.request().postDataJSON());
    if (payloads.length === 1) return route.fulfill({ status: 503, json: { ok: false } });
    await route.fulfill({ status: 202, json: { ok: true, data: { received: true } } });
  });
  await page.goto(ROUTES.contact + '?exam=ssc-gd&paper=practice&q=4&qid=c161b5a4-9870-42e0-a682-0dbfe2ae9c53&source=old');
  const form = page.locator('#question-report-form');
  await expect(form.getByLabel('Question Number')).toHaveValue('4');
  await form.getByLabel('Question Number').fill('5');
  const send = form.getByRole('button', { name: 'Submit report' });
  await send.click();
  await expect(form.getByRole('status')).toContainText('Try again');
  await send.click();
  await expect(form.getByRole('status')).toContainText('Report received');
  await expect(send).toBeDisabled();
  expect(payloads).toHaveLength(2);
  expect(payloads[1]).toMatchObject({ questionNo: '5' });
  expect(payloads[1]).not.toHaveProperty('id');
  expect(payloads[1]).not.toHaveProperty('source');
});
