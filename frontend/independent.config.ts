import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['src/blockchain/*.independent.test.ts','src/blockchain/walletReconnect.test.ts','src/blockchain/walletProvider.test.ts','src/features/wallet/OnchainWalletControl.session.test.tsx','src/features/reviewer/useReviewerAccount.test.tsx'],setupFiles:['./g2-no-network.setup.ts'],testTimeout:5000}});
