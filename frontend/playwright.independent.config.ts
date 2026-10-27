import {defineConfig} from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  testMatch: 'connection-session.independent.e2e.ts',
  timeout: 30_000,
  outputDir: 'test-results/independent',
  reporter: [['list'], ['json', {outputFile: 'test-results/independent.json'}]],
  use: {...base.use, viewport: {width: 1280, height: 900}},
});
