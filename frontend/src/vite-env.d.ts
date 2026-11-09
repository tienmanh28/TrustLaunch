/// <reference types="vite/client" />

import type {EIP1193Provider} from 'viem';

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

interface ImportMetaEnv {
  readonly VITE_GOVERNANCE_API_AVAILABLE?: string;
  readonly VITE_GOVERNANCE_RPC_URL?: string;
  readonly VITE_GOVERNANCE_MANIFEST?: string;
  readonly VITE_VESTING_RPC_URL?: string;
  readonly VITE_VESTING_VAULT_ADDRESS?: string;
  readonly VITE_APP_PRESENTATION?: string;
  readonly VITE_SEPOLIA_RPC_URL?: string;
  readonly VITE_SEPOLIA_MOCK_USDC_ADDRESS?: string;
  readonly VITE_SEPOLIA_ESCROW_ADDRESS?: string;
  readonly VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS?: string;
  readonly VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS?: string;
  readonly VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK?: string;
  /** Development-only CredentialNFT address; no public deployment exists yet. */
  readonly VITE_CREDENTIAL_NFT_ADDRESS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
