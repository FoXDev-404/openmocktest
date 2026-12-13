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
const SHOW_ADS = Boolean(
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT || process.env.NEXT_PUBLIC_SHOW_AD_PLACEHOLDER === '1',
);
const SHOW_UTM_INSPECTOR = process.env.NEXT_PUBLIC_ENABLE_UTM_INSPECTOR === '1';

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
  // Un-stick fixed/sticky page headers while capturing isolated content bands so
  // scrolling a section (especially taller than the viewport on mobile) never paints
  // the sticky SiteHeader over the top of the band (e.g. #social-loop-heading).
  const stickyHeaders = await locator.evaluate((el: HTMLElement) => {
    if (el.closest('header')) return [];
    const saved: { index: number; position: string }[] = [];
    const headers = Array.from(document.querySelectorAll<HTMLElement>('header'));
    headers.forEach((header, index) => {
      if (getComputedStyle(header).position === 'sticky') {
        saved.push({ index, position: header.style.position });
        header.style.position = 'relative';
      }
    });
    return saved;
  });

  try {
    await locator.scrollIntoViewIfNeeded();
    // A fractional page offset rounds the same 130px element to 130 or 131 screenshot pixels.
    // Align the capture origin on both pages and retain the full element and strict dimension check.
    const previous = await locator.evaluate((el: HTMLElement) => {
      const original = { translate: el.style.translate, position: el.style.position, top: el.style.top };
      const rect = el.getBoundingClientRect();
      // Round static band origins before text rasterization so removing empty ad slots
      // never shifts glyphs by 1px with CSS translate.
      if (getComputedStyle(el).position === 'static') {
        el.style.position = 'relative';
        el.style.top = Math.round(rect.y) - rect.y + 'px';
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
      await locator.evaluate((el: HTMLElement, original) => {
        Object.assign(el.style, original);
      }, previous);
    }
  } finally {
    if (stickyHeaders.length > 0) {
      await locator.evaluate((_, saved) => {
        const headers = Array.from(document.querySelectorAll<HTMLElement>('header'));
        for (const item of saved) {
          const header = headers[item.index];
          if (header) header.style.position = item.position;
        }
      }, stickyHeaders);
    }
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
            'header',
            '#blueprint-overview .lg\\:col-span-7 p',
            '#hero-saved-box',
            '#chapter-breakdown > div.grid',
            ...(viewport.width < 1024 ? ['div.fixed.bottom-0.md\\:hidden'] : []),
          ];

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

          if (viewport.width < 1024) {
            // Mockup squeezes the question pane with flex-1 + overflow-hidden, crushing the tabs
            // bar to 21px; apply the documented mobile vertical scroll layout (DEVIATIONS.md) on
            // the mockup so tabs and palette are compared unclipped.
            await page.evaluate(() => {
              const runner = document.getElementById('cbt-runner-view');
              const pane = runner?.firstElementChild as HTMLElement | null;
              const aside = runner?.querySelector('aside') as HTMLElement | null;
              if (runner) {
                runner.style.overflowY = 'auto';
                runner.style.overflowX = 'hidden';
              }
              if (pane) {
                pane.style.flex = '0 0 auto';
                pane.style.overflow = 'visible';
              }
              if (aside) {
                aside.style.flexShrink = '0';
                aside.style.overflow = 'visible';
              }
            });
            const stage2Bands = [
              {
                name: 'stage2-toolbar',
                selector: '#cbt-overlay > div',
                masks: [
                  '#cbt-overlay > div > div:first-child',
                  '#cbt-lang-btn',
                  '#cbt-header-controls > div',
                ],
              },
              { name: 'stage2-tabs', selector: '#cbt-runner-view > div:first-child > div:first-child', masks: [] },
              { name: 'stage2-palette', selector: '#cbt-runner-view > aside', masks: ['#cbt-runner-view > aside > div > div:first-child'] },
            ];
            const mockupBandShots = new Map<string, Buffer>();
            for (const band of stage2Bands) {
              const loc = page.locator(band.selector).first();
              const masks = await visibleMasks(page, band.masks);
              mockupBandShots.set(
                band.name,
                await screenshotLocator(loc, `${base}-${band.name}-mockup.png`, masks),
              );
            }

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
            // Capture full mobile Stage 2 app viewport for audit inspection alongside scoped band comparisons.
            await screenshot(page, `${base}-stage2-app.png`, await visibleMasks(page, spec.mask), false);

            record(
              compareDiff({
                specId: `${spec.id} (stage1)`,
                label,
                base,
                mockupShot: mockupStage1Shot,
                appShot: appStage1Shot,
              }),
            );

            for (const band of stage2Bands) {
              const loc = page.locator(band.selector).first();
              if (band.name === 'stage2-palette') await page.locator('#cbt-palette-toggle').click();
              const masks = await visibleMasks(page, band.masks);
              const appBandShot = await screenshotLocator(loc, `${base}-${band.name}-app.png`, masks);
              const mockupBandShot = mockupBandShots.get(band.name);
              if (!mockupBandShot) {
                record(`Missing mockup shot for ${band.name}`);
                continue;
              }
              record(
                compareDiff({
                  specId: `${spec.id} (${band.name})`,
                  label,
                  base: `${base}-${band.name}`,
                  mockupShot: mockupBandShot,
                  appShot: appBandShot,
                }),
              );
            }

            await page.locator('#cbt-exit-btn').click();
            await page.locator('#confirm-exit-btn').click();
            await page.waitForSelector('#cbt-overlay.hidden', { state: 'attached' });
            await page.evaluate(() => localStorage.clear());
            continue;
          }

          const mockupStage2Masks = await visibleMasks(page, spec.mask);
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
          const appStage2Masks = await visibleMasks(page, spec.mask);
          const appStage2Shot = await screenshot(
            page,
            `${base}-stage2-app.png`,
            appStage2Masks,
            false,
          );
          await page.locator('#cbt-exit-btn').click();
          await page.locator('#confirm-exit-btn').click();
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

        if (spec.id === 'home' || spec.id === 'result' || spec.id === 'exam-hub') {
          type VisualBand = {
            name: string;
            selector?: string;
            mockupSelector?: string;
            appSelector?: string;
            masks?: string[];
          };
          const bands: readonly VisualBand[] =
            spec.id === 'home'
              ? [
                  { name: 'hero', selector: 'main > section:nth-of-type(1)', masks: ['#heroCbtTimer', 'main > section:nth-of-type(2)'] },
                  { name: 'exams', selector: '#exams' },
                  ...(SHOW_ADS ? [{ name: 'ad-top', selector: 'main > section:nth-of-type(4)' }] : []),
                  {
                    name: 'bento',
                    mockupSelector: 'main > section:nth-of-type(5)',
                    appSelector: SHOW_ADS ? 'main > section:nth-of-type(5)' : 'main > section:nth-of-type(4)',
                  },
                  {
                    name: 'practice',
                    mockupSelector: 'main > section:nth-of-type(6)',
                    appSelector: SHOW_ADS ? 'main > section:nth-of-type(6)' : 'main > section:nth-of-type(5)',
                  },
                  { name: 'community', selector: '#community' },
                  ...(SHOW_ADS ? [{ name: 'ad-bottom', selector: 'main > section:nth-of-type(8)' }] : []),
                  { name: 'faq', selector: '#faq' },
                ]
              : spec.id === 'exam-hub'
                ? [
                    { name: 'diagnostic', selector: '.hero-mesh .shadow-glass' },
                    { name: 'pattern', selector: '#ptab-cbt1' },
                    { name: 'planner', selector: '#exam-pattern > div:last-child' },
                    { name: 'calculator', selector: '#score-calculator > div > div:first-child' },
                    { name: 'syllabus', selector: '#syllabus-grid' },
                  ]
                : [
                    { name: 'kpis', selector: 'div.grid.grid-cols-1.sm\\:grid-cols-2.lg\\:grid-cols-5' },
                    {
                      name: 'social',
                      selector: 'section[aria-labelledby="social-loop-heading"]',
                      ...(viewport.width < 640 ? { masks: ['#social-loop-heading'] } : {}),
                    },
                    ...(SHOW_ADS ? [{ name: 'ad1', selector: '[aria-label="Advertisement Slot 1"]' }] : []),
                    { name: 'chapters', selector: '#chapterwise-section' },
                    { name: 'rankings', selector: 'section[aria-label="Diagnostics and Next Steps"] > div:first-child' },
                    { name: 'diagnostic', selector: '#weakest-diagnostic-banner', masks: ['#weakest-diagnostic-banner p'] },
                    { name: 'streak', selector: '#continue-streak-grid' },
                    ...(SHOW_ADS ? [{ name: 'ad2', selector: '[aria-label="Advertisement Slot 2"]' }] : []),
                    { name: 'review-options', selector: '#question-review-list article:first-child .grid' },
                  ];

          await page.setViewportSize(viewport);
          await openMockup(page, spec.mockup);
          if (spec.id === 'home') {
            await homeReference(page);
            await seedPractice(page);
            if (viewport.width < 640) {
              // Match documented mobile >=44px touch-target floors (A4 / DEVIATIONS.md).
              await page
                .locator(
                  '.hero-chip, .hero-q-tab, #heroResetPreviewBtn, #heroNextQBtn, .cat-pill, #dailyResetBtn, #dailyWhatsappShare, #dailyNextBtn, #typingRestartBtn, #typing a[href="/typing-tool/"]',
                )
                .evaluateAll((els) => {
                  for (const el of els) (el as HTMLElement).style.minHeight = '44px';
                });
            }
          } else if (spec.id === 'exam-hub' && viewport.width < 640) {
            await page
              .locator(
                '.ntab-btn, #diag-lang-btn, #diag-opts button, #diag-prev, #diag-next, .ptab-btn, #plan-cbt1, #plan-cbt2, #calc-cbt1, #calc-cbt2',
              )
              .evaluateAll((els) => {
                for (const el of els) (el as HTMLElement).style.minHeight = '44px';
              });
          } else if (spec.id === 'result') {
            if (!SHOW_UTM_INSPECTOR) {
              await page.evaluate(() => {
                document.querySelector('[data-i18n="btnUtmInspector"]')?.closest('button')?.remove();
              });
            }
            // Match A4 WCAG AA contrast remediation (#229ED9 -> #0284C7 sky-600) on Telegram CTA.
            await page.locator('[data-i18n="btnTgPdf"]').evaluate((el: HTMLElement) => {
              el.style.backgroundColor = 'rgb(2, 132, 199)';
            });
            if (viewport.width < 640) {
              // result.html falls back to system-ui (3 lines, 72px) on #social-loop-heading while
              // the app uses Plus Jakarta Sans (2 lines, 48px, -24px delta). Align box height and mask.
              await page.locator('#social-loop-heading').evaluate((el: HTMLElement) => {
                el.style.height = '48px';
                el.style.overflow = 'hidden';
              });
              await page
                .locator(
                  'section[aria-labelledby="social-loop-heading"] a, section[aria-labelledby="social-loop-heading"] button',
                )
                .evaluateAll((els) => {
                  for (const el of els) {
                    const htmlEl = el as HTMLElement;
                    htmlEl.style.minHeight = '44px';
                    htmlEl.style.display = 'inline-flex';
                    htmlEl.style.alignItems = 'center';
                    htmlEl.style.justifyContent = 'center';
                  }
                });
            }
          }
          const mockupShots = new Map<string, Buffer>();
          for (const band of bands) {
            const loc = page.locator(band.mockupSelector ?? band.selector ?? '').first();
            const dynamicMasks = band.masks ? await visibleMasks(page, band.masks) : [];
            mockupShots.set(
              band.name,
              await screenshotLocator(loc, `${base}-${band.name}-mockup.png`, dynamicMasks),
            );
          }

          if (spec.id === 'result') await seedResultRouteMocks(page);
          await page.setViewportSize(viewport);
          await page.goto(new URL(spec.route, APP_ORIGIN).toString(), { waitUntil: 'load' });
          if (spec.id === 'home') await waitForPractice(page);
          else await page.waitForSelector(spec.id === 'result' ? '#kpi-score-val' : '#diag-active');
          await page.evaluate(() => document.fonts.ready.then(() => undefined));

          if (spec.id === 'home' || spec.id === 'exam-hub') {
            await screenshot(page, `${base}-app.png`, await visibleMasks(page, spec.mask));
          }
          for (const band of bands) {
            const loc = page.locator(band.appSelector ?? band.selector ?? '').first();
            const dynamicMasks = band.masks ? await visibleMasks(page, band.masks) : [];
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
