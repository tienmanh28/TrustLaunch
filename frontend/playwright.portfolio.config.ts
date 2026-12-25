import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './browser', testMatch: ['website-public.e2e.ts', 'english-website.e2e.ts', 'chunk-recovery.e2e.ts', 'merkle-lab.browser.ts', 'signature-lab.browser.ts', 'evm-lab.browser.ts', 'pow-lab.browser.ts', 'pos-lab.browser.ts'], timeout: 45_000, workers: 1, retries: 0,
  outputDir: 'test-results/portfolio', reporter: [['list'], ['json', {outputFile: 'test-results/portfolio.json'}]],
  use: {locale: 'vi-VN', baseURL: 'http://127.0.0.1:4322', viewport: {width: 390, height: 844}, trace: 'retain-on-failure'},
  webServer: {command: 'bun run preview -- --host 127.0.0.1 --port 4322 --strictPort', url: 'http://127.0.0.1:4322', reuseExistingServer: false, timeout: 30_000},
  projects: [{name: 'portfolio-chromium', use: {browserName: 'chromium'}}],
});
