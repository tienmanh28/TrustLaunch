import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['src/blockchain/*.autonomous.test.ts','src/features/reviewer/PostWithdrawHistory.autonomous.test.tsx','src/blockchain/gateway.test.ts','src/blockchain/registryGateway.test.ts','src/blockchain/sessionPreflight.test.ts'],setupFiles:['./g2-no-network.setup.ts'],testTimeout:5000}});
