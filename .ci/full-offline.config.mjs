import {fileURLToPath} from 'node:url';

export default {
  root: fileURLToPath(new URL('../frontend/', import.meta.url)),
  cacheDir: fileURLToPath(new URL('../.ci-results/vitest-cache/', import.meta.url)),
  test: {
    exclude: ['**/node_modules/**', '**/.git/**', ...[
      'store', 'sync', 'reviewerStore', 'postWithdraw.autonomous',
      'apiResponse', 'httpBoundary', 'storedCursor',
    ].map(name => `src/indexer/${name}.test.ts`)],
    setupFiles: [fileURLToPath(new URL('../frontend/g2-no-network.setup.ts', import.meta.url))],
    maxWorkers: 2,
  },
};
