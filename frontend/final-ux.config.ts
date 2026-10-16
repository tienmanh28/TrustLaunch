import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['src/blockchain/wrongNetwork.acceptance.test.ts','src/features/wallet/WrongNetwork.acceptance.test.tsx','src/features/reviewer/Invitations.finalUx.test.tsx','src/blockchain/reviewDiscovery.test.ts'],setupFiles:['./g2-no-network.setup.ts'],testTimeout:10000,fileParallelism:false,cache:false}});
