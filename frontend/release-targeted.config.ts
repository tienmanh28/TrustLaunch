import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['src/blockchain/rpcClassification.release.test.ts','src/blockchain/rpcTransport.jsonRateLimit.test.ts'],testTimeout:5000}});
