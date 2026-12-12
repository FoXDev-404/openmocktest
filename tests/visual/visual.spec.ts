import { homeReference,seedPractice,waitForPractice } from '../support/home-fixture';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import parityMapJson from '../../design/parity-map.json';
import { mockAttemptPaperRoute } from '../support/attempt-fixture';
import { APP_ORIGIN, openMockup } from '../support/mockup';
import { seedResultRouteMocks } from '../support/result-fixture';

type ViewportSize = { width: number; height: number };

type MockupPageSpec = {
  id: string;
  mockup: string;
  route: string;
  fixture: string;
  built: boolean;
  viewports: ViewportSize[];
  mask: string[];
};

const { pages } = parityMapJson as { pages: MockupPageSpec[] };
const DIFF_DIR = path.join(process.cwd(), 'design', 'diffs');
const DIFF_LIMIT_PERCENT = 2;

async function visibleMasks(
  page: import('@playwright/test').Page,
  selectors: string[],
): Promise<import('@playwright/test').Locator[]> {
  const masks: import('@playwright/test').Locator[] = [];
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    if ((await locator.count()) > 0) masks.push(locator);
  }
  return masks;
}

async function screenshot(
  page: import('@playwright/test').Page,
  file: string,
  mask: import('@playwright/test').Locator[],
  fullPage = true,
  clip?: { x: number; y: number; width: number; height: number },
): Promise<Buffer> {
  return page.screenshot({
    path: file,
    fullPage,
    clip,
    animations: 'disabled',
    caret: 'hide',
    mask,
  });
}

async function screenshotLocator(
  locator: import('@playwright/test').Locator,
  file: string,
  mask: import('@playwright/test').Locator[],
): Promise<Buffer> {
  // A fractional page offset rounds the same 130px element to 130 or 131 screenshot pixels.
  // Align the capture origin on both pages and retain the full element and strict dimension check.
  const previous = await locator.evaluate((el: HTMLElement) => {
    const original = {translate:el.style.translate,position:el.style.position,top:el.style.top};
    const rect = el.getBoundingClientRect();
    // Round the hub band's layout origin before text rasterization. Translating
    // already-painted text can shift glyphs by a pixel on a fractional baseline.
    if(el.closest('#syllabus, #exam-pattern, #score-calculator') && getComputedStyle(el).position==='static'){
      el.style.position='relative';
      el.style.top=Math.round(rect.y)-rect.y+'px';
      return original;
    }
    el.style.translate = `${Math.round(rect.x) - rect.x}px ${Math.round(rect.y) - rect.y}px`;
    return original;
  });
  try {
    return await locator.screenshot({
    path: file,
    animations: 'disabled',
    caret: 'hide',
    mask,
    });
  } finally {
    await locator.evaluate((el: HTMLElement, original) => { Object.assign(el.style,original); }, previous);
  }
}

function compareDiff(options: {
  specId: string;
  label: string;
  base: string;
  mockupShot: Buffer;
  appShot: Buffer;
}): string | null {
  const mockupPng = PNG.sync.read(options.mockupShot);
  const appPng = PNG.sync.read(options.appShot);

  if (mockupPng.width !== appPng.width || mockupPng.height !== appPng.height) {
    return `Visual size mismatch for ${options.specId} at ${options.label}: mockup ${mockupPng.width}x${mockupPng.height}, app ${appPng.width}x${appPng.height}. See ${options.base}-mockup.png and ${options.base}-app.png`;
  }

  const diff = new PNG({ width: mockupPng.width, height: mockupPng.height });
  const diffPixels = pixelmatch(
    mockupPng.data,
    appPng.data,
    diff.data,
    mockupPng.width,
    mockupPng.height,
    {
      threshold: 0.1,
      includeAA: false,
      alpha: 0.5,
      diffColor: [225, 29, 72],
    },
  );
  fs.writeFileSync(`${options.base}.png`, PNG.sync.write(diff));

  const totalPixels = mockupPng.width * mockupPng.height;
  const percent = (diffPixels / totalPixels) * 100;
  console.log(
    `[visual] ${options.specId} @ ${options.label}: ${diffPixels}/${totalPixels} pixels (${percent.toFixed(2)}%) -> ${options.base}.png`,
  );

  if (percent > DIFF_LIMIT_PERCENT) {
    return `${options.specId} @ ${options.label} differs by ${percent.toFixed(2)}% (limit ${DIFF_LIMIT_PERCENT}%). See ${options.base}.png`;
  }
  return null;
}

for (const spec of pages) {
  test.describe(`visual: ${spec.id}`, () => {
    test.skip(!spec.built, 'page not built yet');

    test('matches the mockup', async ({ page }) => {
      test.setTimeout(180_000);
      test.info().annotations.push({ type: 'fixture', description: spec.fixture });
      test.info().annotations.push({ type: 'mockup', description: spec.mockup });
      fs.mkdirSync(DIFF_DIR, { recursive: true });
      const failures: string[] = [];
      const record = (issue: string | null) => {
        if (issue) failures.push(issue);
      };

      for (const viewport of spec.viewports) {
        const label = `${viewport.width}x${viewport.height}`;
        const base = path.join(DIFF_DIR, `${spec.id}-${label}`);

        if (spec.id === 'attempt-cbt') {
          const stage1MaskSelectors = [
            '#blueprint-overview .lg\\:col-span-7 p',
            '#hero-saved-box',
            '#chapter-breakdown > div.grid',
          ];
          const stage2MaskSelectors =
            viewport.width < 1024
              ? [...spec.mask, '#cbt-runner-view > div:first-child']
              : spec.mask;

          await page.setViewportSize(viewport);
          await openMockup(page, spec.mockup);
          const mockupStage1Masks = await visibleMasks(page, stage1MaskSelectors);
          const mockupStage1Shot = await screenshot(
            page,
            `${base}-mockup.png`,
            mockupStage1Masks,
            false,
          );

          await page.locator('[data-launch-cbt]').first().click();
          await page.waitForSelector('#cbt-overlay.flex');
          const mockupStage2Masks = await visibleMasks(page, stage2MaskSelectors);
          const mockupStage2Shot = await screenshot(
            page,
            `${base}-stage2-mockup.png`,
            mockupStage2Masks,
            false,
          );

          await mockAttemptPaperRoute(page);
          await page.setViewportSize(viewport);
          await page.goto(new URL(spec.route, APP_ORIGIN).toString(), { waitUntil: 'load' });
          await page.waitForSelector('#blueprint-overview');
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          const appStage1Masks = await visibleMasks(page, stage1MaskSelectors);
          const appStage1Shot = await screenshot(
            page,
            `${base}-app.png`,
            appStage1Masks,
            false,
          );

          await page.locator('[data-launch-cbt]').first().click();
          await page.waitForSelector('#cbt-overlay.flex');
          await page.waitForSelector('#cbt-q-text');
          const appStage2Masks = await visibleMasks(page, stage2MaskSelectors);
          const appStage2Shot = await screenshot(
            page,
            `${base}-stage2-app.png`,
            appStage2Masks,
            false,
          );
          await page.locator('#cbt-exit-btn').click();
          await page.waitForSelector('#cbt-overlay.hidden', { state: 'attached' });
          await page.evaluate(() => localStorage.clear());

          record(
            compareDiff({
              specId: `${spec.id} (stage1)`,
              label,
              base,
              mockupShot: mockupStage1Shot,
              appShot: appStage1Shot,
            }),
          );
          record(
            compareDiff({
              specId: `${spec.id} (stage2)`,
              label,
              base: `${base}-stage2`,
              mockupShot: mockupStage2Shot,
              appShot: appStage2Shot,
            }),
          );
          continue;
        }

        if (spec.id === 'result' || spec.id === 'exam-hub') {
          const bands: readonly { name: string; selector: string }[] = spec.id === 'exam-hub' ? [
            { name: 'header', selector: 'header' },
            { name: 'diagnostic', selector: '.hero-mesh .shadow-glass' },
            { name: 'pattern', selector: '#ptab-cbt1' },
            { name: 'planner', selector: '#exam-pattern > div:last-child' },
            { name: 'calculator', selector: '#score-calculator > div > div:first-child' },
            { name: 'syllabus', selector: '#syllabus-grid' },
          ] : [
            { name: 'header', selector: 'header' },
            { name: 'kpis', selector: 'div.grid.grid-cols-1.sm\\:grid-cols-2.lg\\:grid-cols-5' },
            { name: 'social', selector: 'section[aria-labelledby="social-loop-heading"]' },
            { name: 'ad1', selector: '[aria-label="Advertisement Slot 1"]' },
            { name: 'chapters', selector: '#chapterwise-section' },
            { name: 'rankings', selector: 'section[aria-label="Diagnostics and Next Steps"] > div:first-child' },
            { name: 'diagnostic', selector: '#weakest-diagnostic-banner' },
            { name: 'streak', selector: '#continue-streak-grid' },
            { name: 'ad2', selector: '[aria-label="Advertisement Slot 2"]' },
            { name: 'review-options', selector: '#question-review-list article:first-child .grid' },
          ];

          await page.setViewportSize(viewport);
          await openMockup(page, spec.mockup);
          const mockupShots = new Map<string, Buffer>();
          for (const band of bands) {
            const loc = page.locator(band.selector).first();
            await loc.scrollIntoViewIfNeeded();
            const dynamicMasks =
              spec.id === 'result' && band.name === 'diagnostic'
                ? await visibleMasks(page, ['#weakest-diagnostic-banner p'])
                : [];
            mockupShots.set(
              band.name,
              await screenshotLocator(loc, `${base}-${band.name}-mockup.png`, dynamicMasks),
            );
          }

          if (spec.id === 'result') await seedResultRouteMocks(page);
          await page.setViewportSize(viewport);
          await page.goto(new URL(spec.route, APP_ORIGIN).toString(), { waitUntil: 'load' });
          await page.waitForSelector(spec.id === 'result' ? '#kpi-score-val' : '#diag-active');
          await page.evaluate(() => document.fonts.ready.then(() => undefined));

          if (spec.id === 'exam-hub') await screenshot(page, `${base}-app.png`, []);
          for (const band of bands) {
            const loc = page.locator(band.selector).first();
            await loc.scrollIntoViewIfNeeded();
            const dynamicMasks =
              spec.id === 'result' && band.name === 'diagnostic'
                ? await visibleMasks(page, ['#weakest-diagnostic-banner p'])
                : [];
            const appShot = await screenshotLocator(
              loc,
              `${base}-${band.name}-app.png`,
              dynamicMasks,
            );
            const mockupShot = mockupShots.get(band.name);
            if (!mockupShot) {
              record(`Missing mockup shot for ${band.name}`);
              continue;
            }
            record(
              compareDiff({
                specId: `${spec.id} (${band.name})`,
                label,
                base: `${base}-${band.name}`,
                mockupShot,
                appShot,
              }),
            );
          }
          continue;
        }

        await page.setViewportSize(viewport);
        await openMockup(page, spec.mockup);
        if(spec.id==='home'){
          await homeReference(page);
          await seedPractice(page);
        }
        const mockupMasks = await visibleMasks(page, spec.mask);
        const mockupShot = await screenshot(page, `${base}-mockup.png`, mockupMasks);

        await page.setViewportSize(viewport);
        await page.goto(new URL(spec.route, APP_ORIGIN).toString(), { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        if(spec.id==='home') await waitForPractice(page);
        const appMasks = await visibleMasks(page, spec.mask);
        const appShot = await screenshot(page, `${base}-app.png`, appMasks);

        record(
          compareDiff({
            specId: spec.id,
            label,
            base,
            mockupShot,
            appShot,
          }),
        );
      }

      expect(failures, failures.join('\n')).toEqual([]);
    });
  });
}
