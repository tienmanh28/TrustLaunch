import base from '/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112/frontend/playwright.portfolio.config.ts';
// Final regression: all five Phase 6 lab suites against the Full DApp build (dist-full).
export default {...base, testDir: '/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112/frontend/browser',
  testMatch: ['merkle-lab.browser.ts', 'signature-lab.browser.ts', 'evm-lab.browser.ts', 'pow-lab.browser.ts', 'pos-lab.browser.ts'],
  outputDir: '/home/tienm/trustlaunch-evidence/phase6-readiness-20261113/full-lab-browser-results',
  reporter: [['list'], ['json', {outputFile: '/home/tienm/trustlaunch-evidence/phase6-readiness-20261113/regression-browser-full-labs.json'}]],
  webServer: {...base.webServer, command: 'bun run preview:full -- --host 127.0.0.1 --port 4322 --strictPort', cwd: '/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112/frontend'}};
