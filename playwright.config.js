import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results/frontend',
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:4179',
    channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
    locale: 'de-DE',
    serviceWorkers: 'block',
  },
  globalSetup: './e2e/preview.mjs',
});
