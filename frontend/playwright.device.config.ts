import {defineConfig} from '@playwright/test';
import base from './playwright.config';

// Select only native Playwright fixtures. Legacy CJS gates launch Chromium themselves.
const engine = process.env.QA_ENGINE === 'webkit' ? 'webkit' : 'chromium';
export default defineConfig({
  ...base,
  use: {...base.use, actionTimeout: 20_000, navigationTimeout: 30_000},
  outputDir: `test-results-device-${engine}`,
  grep: /device:|routes, accessibility|built RPC|header menus|guided status/,
  reporter: [['list'], ['json', {outputFile: `test-results-device-${engine}/results.json`}]],
  projects: [{name: engine, use: {browserName: engine, ...(engine === 'webkit' && process.env.QA_WEBKIT_EXECUTABLE ? {launchOptions: {executablePath: process.env.QA_WEBKIT_EXECUTABLE}} : {})}}],
});
