import {defineConfig} from '@playwright/test';
const hosted = process.env.TRUSTLAUNCH_PUBLICATION_URL;
if (hosted) {
  const url = new URL(hosted);
  if (url.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)?trustlaunch\.pages\.dev$/.test(url.hostname) || url.pathname !== '/') throw new Error('Unexpected publication test origin');
}
export default defineConfig({testDir: './browser', testMatch: ['publication.browser.ts', 'click-only.browser.ts', 'headers.browser.ts'], timeout: 45_000, workers: 1, retries: 0,
  outputDir: 'test-results/publication', reporter: [['list'], ['json', {outputFile: process.env.TRUSTLAUNCH_PUBLICATION_REPORT ?? 'test-results/publication.json'}]],
  use: {locale: 'vi-VN', baseURL: hosted ?? 'http://127.0.0.1:4328', viewport: {width: 390, height: 844}, trace: 'retain-on-failure'},
  webServer: hosted ? undefined : {command: 'node scripts/serve-publication.mjs', url: 'http://127.0.0.1:4328', reuseExistingServer: false},
  projects: [{name: 'publication-chromium', use: {browserName: 'chromium'}}],
});
