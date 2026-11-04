import {defineConfig} from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  testMatch: 'final-ux.e2e.ts',
  testIgnore: [],
  timeout: 45_000,
  outputDir: 'test-results/final-ux',
  reporter: [['list'], ['json', {outputFile: 'test-results/final-ux.json'}]],
  use: {...base.use, baseURL: 'http://127.0.0.1:4319'},
  webServer: {
    command: 'bun run preview:full -- --host 127.0.0.1 --port 4319 --strictPort',
    url: 'http://127.0.0.1:4319',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
