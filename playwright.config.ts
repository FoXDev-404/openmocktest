import { defineConfig } from '@playwright/test';

const APP_ORIGIN = process.env.APP_ORIGIN ?? 'http://127.0.0.1:3000';
const DESIGN_ORIGIN = process.env.DESIGN_ORIGIN ?? 'http://127.0.0.1:3100';

export default defineConfig({
  testDir: './tests',
  testMatch: ['**/*.spec.ts'],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results',
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: APP_ORIGIN,
    headless: true,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run dev',
      url: APP_ORIGIN,
      reuseExistingServer: true,
      timeout: 180_000,
    },
    {
      command: 'node tests/support/design-server.mjs',
      url: `${DESIGN_ORIGIN}/design/home.html`,
      reuseExistingServer: true,
      timeout: 30_000,
    },
  ],
});
