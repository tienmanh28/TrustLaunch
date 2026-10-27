import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['src/blockchain/CombinedDelta.offline.test.ts'], setupFiles:['./g2-no-network.setup.ts'],testTimeout:10000}});
