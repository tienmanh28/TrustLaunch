import config from '/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112/frontend/playwright.portfolio.config.ts';

// Reuse the exact Signature workflow suite against the locally compiled Full DApp.
export default {
  ...config,
  testDir: '/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112/frontend/browser',
  testMatch: ['signature-lab.browser.ts'],
  outputDir: '/tmp/trustlaunch-p6-sig02/full-browser-results',
  reporter: [['list'], ['json', {outputFile: '/tmp/trustlaunch-p6-sig02/full-browser.json'}]],
  webServer: {
    command: 'bun run preview:full -- --host 127.0.0.1 --port 4322 --strictPort',
    cwd: '/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112/frontend',
    url: 'http://127.0.0.1:4322', reuseExistingServer: false, timeout: 30_000,
  },
};
