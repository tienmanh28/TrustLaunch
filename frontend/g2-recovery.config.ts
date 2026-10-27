import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['src/features/reviewer/ProviderRecovery.candidate.test.tsx'],setupFiles:['./g2-no-network.setup.ts'],testTimeout:15000,fileParallelism:false}});
