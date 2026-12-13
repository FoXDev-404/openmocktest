import { homeReference,seedPractice,waitForPractice } from '../support/home-fixture';
import { expect, test } from '@playwright/test';
import parityMapJson from '../../design/parity-map.json';
import { mockAttemptPaperRoute } from '../support/attempt-fixture';
import { hrefKey, normalizeText, openMockup } from '../support/mockup';
import { seedResultRouteMocks } from '../support/result-fixture';
import { hubReference,checkHub } from '../support/hub-fixture';

type ViewportSize = { width: number; height: number };

type Ignore = {
  ids?: string[];
  text?: string[];
  hrefs?: string[];
};

type MockupPageSpec = {
  id: string;
  mockup: string;
  route: string;
  fixture: string;
  built: boolean;
  viewports: ViewportSize[];
  mask: string[];
  ignore?: Ignore;
};

type PageFacts = {
  origin: string;
  ids: string[];
  i18n: string[];
  headings: string[];
  texts: string[];
  hrefs: string[];
  bodyText: string;
};

const { pages } = parityMapJson as { pages: MockupPageSpec[] };

async function collectFacts(page: import('@playwright/test').Page): Promise<PageFacts> {
  return page.evaluate(() => {
    const norm = (value: string | null | undefined): string =>
      (value ?? '').replace(/\s+/g, ' ').trim();
    const unique = (values: string[]): string[] => [...new Set(values.filter(Boolean))];

    const ids = unique(Array.from(document.querySelectorAll('[id]')).map((el) => el.id));
    const i18n = unique(
      Array.from(document.querySelectorAll('[data-i18n]')).map(
        (el) => el.getAttribute('data-i18n') ?? '',
      ),
    );
    const headings = unique(
      Array.from(document.querySelectorAll('h1, h2, h3, h4')).map((el) => norm(el.textContent)),
    );
    const texts = unique(
      Array.from(document.querySelectorAll('button, a')).map((el) => norm(el.textContent)),
    );
    const hrefs = unique(
      Array.from(document.querySelectorAll('a[href]')).map(
        (el) => el.getAttribute('href') ?? '',
      ),
    );

    const clone = document.body.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('script, style, noscript, template').forEach((el) => el.remove());
    const bodyText = norm(clone.textContent);

    return {
      origin: window.location.origin,
      ids,
      i18n,
      headings,
      texts,
      hrefs,
      bodyText,
    };
  });
}

function ignored(value: string, tokens: string[] | undefined): boolean {
  if (!tokens || tokens.length === 0) return false;
  const normalized = normalizeText(value);
  return tokens.some((token) => normalized.includes(token));
}

for (const spec of pages) {
  test.describe(`parity: ${spec.id}`, () => {
    test.skip(!spec.built, 'page not built yet');

    test('matches the mockup', async ({ page }) => {
      test.setTimeout(90_000);
      test.info().annotations.push({ type: 'fixture', description: spec.fixture });
      test.info().annotations.push({ type: 'mockup', description: spec.mockup });

      await openMockup(page, spec.mockup);
      if(spec.id==='exam-hub') await hubReference(page);
      if(spec.id==='home') await homeReference(page);
      const mockup = await collectFacts(page);
      if(spec.id==='home') await seedPractice(page);

      if (spec.id === 'attempt-cbt') {
        await mockAttemptPaperRoute(page);
      } else if (spec.id === 'result') {
        await seedResultRouteMocks(page);
      }

      await page.goto(spec.route, { waitUntil: 'load' });
      if(spec.id==='home') await waitForPractice(page);
      if(spec.id==='exam-hub') await checkHub(page);
      if (spec.id === 'attempt-cbt') {
        await page.waitForSelector('#blueprint-overview');
      } else if (spec.id === 'result') {
        await page.waitForSelector('#kpi-score-val');
      }
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const app = await collectFacts(page);

      const ignore = spec.ignore ?? {};
      const appIds = new Set(app.ids);
      const appI18n = new Set(app.i18n);
      const appHrefs = new Set(
        app.hrefs
          .map((href) => hrefKey(href, app.origin))
          .filter((href): href is string => href !== null),
      );

      const missing = {
        ids: mockup.ids
          .filter((id) => !ignored(id, ignore.ids) && !appIds.has(id))
          .sort(),
        i18n: mockup.i18n
          .filter((key) => !ignored(key, ignore.ids) && !appI18n.has(key))
          .sort(),
        headings: mockup.headings
          .filter((text) => !ignored(text, ignore.text) && !app.bodyText.includes(text))
          .sort(),
        texts: mockup.texts
          .filter((text) => !ignored(text, ignore.text) && !app.bodyText.includes(text))
          .sort(),
        hrefs: [
          ...new Set(
            mockup.hrefs
              .map((href) => hrefKey(href, mockup.origin))
              .filter((href): href is string => href !== null)
              .filter((href) => !ignored(href, ignore.hrefs) && !appHrefs.has(href)),
          ),
        ].sort(),
      };

      const total =
        missing.ids.length +
        missing.i18n.length +
        missing.headings.length +
        missing.texts.length +
        missing.hrefs.length;

      const lines = [
        `\n[parity] ${spec.id} (${spec.mockup})`,
        `  ids checked: ${mockup.ids.length}, i18n keys: ${mockup.i18n.length}, headings: ${mockup.headings.length}, texts: ${mockup.texts.length}, hrefs: ${mockup.hrefs.length}`,
        `  missing ids (${missing.ids.length}): ${missing.ids.join(', ') || '-'}`,
        `  missing i18n (${missing.i18n.length}): ${missing.i18n.join(', ') || '-'}`,
        `  missing headings (${missing.headings.length}): ${missing.headings.join(' | ') || '-'}`,
        `  missing texts (${missing.texts.length}): ${missing.texts.join(' | ') || '-'}`,
        `  missing hrefs (${missing.hrefs.length}): ${missing.hrefs.join(', ') || '-'}`,
      ];
      console.log(lines.join('\n'));

      expect(total, lines.join('\n')).toBe(0);
    });
  });
}
