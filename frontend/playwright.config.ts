import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './browser',
  testMatch: '**/*.e2e.ts',
  timeout: 240_000,
  expect: {timeout: 10_000},
  retries: 0,
  workers: 1,
  reporter: [['list'], ['json', {outputFile: 'test-results/browser-results.json'}]],
  use: {baseURL: 'http://127.0.0.1:4312', viewport: {width: 390, height: 844}, trace: 'retain-on-failure'},
  webServer: {command: 'npm run preview -- --host 127.0.0.1 --port 4312 --strictPort', url: 'http://127.0.0.1:4312', reuseExistingServer: !process.env.CI, timeout: 30_000},
  projects: [{name: 'chromium', use: {browserName: 'chromium'}}],
});
