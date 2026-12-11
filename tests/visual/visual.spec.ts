import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import parityMapJson from '../../design/parity-map.json';
import { APP_ORIGIN, openMockup } from '../support/mockup';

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
): Promise<Buffer> {
  const buffer = await page.screenshot({
    path: file,
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    mask,
  });
  return buffer;
}

for (const spec of pages) {
  test.describe(`visual: ${spec.id}`, () => {
    test.skip(!spec.built, 'page not built yet');

    test('matches the mockup', async ({ page }) => {
      test.setTimeout(180_000);
      test.info().annotations.push({ type: 'fixture', description: spec.fixture });
      test.info().annotations.push({ type: 'mockup', description: spec.mockup });
      fs.mkdirSync(DIFF_DIR, { recursive: true });

      for (const viewport of spec.viewports) {
        const label = `${viewport.width}x${viewport.height}`;
        const base = path.join(DIFF_DIR, `${spec.id}-${label}`);

        await page.setViewportSize(viewport);
        await openMockup(page, spec.mockup);
        const mockupMasks = await visibleMasks(page, spec.mask);
        const mockupShot = await screenshot(page, `${base}-mockup.png`, mockupMasks);

        await page.setViewportSize(viewport);
        await page.goto(new URL(spec.route, APP_ORIGIN).toString(), { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const appMasks = await visibleMasks(page, spec.mask);
        const appShot = await screenshot(page, `${base}-app.png`, appMasks);

        const mockupPng = PNG.sync.read(mockupShot);
        const appPng = PNG.sync.read(appShot);

        if (mockupPng.width !== appPng.width || mockupPng.height !== appPng.height) {
          throw new Error(
            `Visual size mismatch for ${spec.id} at ${label}: mockup ${mockupPng.width}x${mockupPng.height}, app ${appPng.width}x${appPng.height}. See ${base}-mockup.png and ${base}-app.png`,
          );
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
        fs.writeFileSync(`${base}.png`, PNG.sync.write(diff));

        const totalPixels = mockupPng.width * mockupPng.height;
        const percent = (diffPixels / totalPixels) * 100;
        console.log(
          `[visual] ${spec.id} @ ${label}: ${diffPixels}/${totalPixels} pixels (${percent.toFixed(2)}%) -> ${base}.png`,
        );

        expect(
          percent,
          `${spec.id} @ ${label} differs by ${percent.toFixed(2)}% (limit ${DIFF_LIMIT_PERCENT}%). See ${base}.png`,
        ).toBeLessThanOrEqual(DIFF_LIMIT_PERCENT);
      }
    });
  });
}
