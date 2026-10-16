import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['resume-receipts.test.ts'],setupFiles:['./g2-no-network.setup.ts'],testTimeout:5000}});
