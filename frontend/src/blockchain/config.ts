import {getAddress, isAddress, type Address} from 'viem';
import {sepolia} from 'viem/chains';

export const SEPOLIA_CHAIN_ID = sepolia.id;
export const SEPOLIA_EXPLORER_URL = sepolia.blockExplorers.default.url;

export interface OnchainConfig {
  chainId: typeof SEPOLIA_CHAIN_ID;
  rpcUrl?: string;
  mockUSDCAddress: Address;
  escrowAddress: Address;
}

export function readOnchainConfig(): OnchainConfig | null {
  const mockUSDC = import.meta.env.VITE_SEPOLIA_MOCK_USDC_ADDRESS?.trim();
  const escrow = import.meta.env.VITE_SEPOLIA_ESCROW_ADDRESS?.trim();
  if (!isAddress(mockUSDC ?? '') || !isAddress(escrow ?? '')) return null;

  return {
    chainId: SEPOLIA_CHAIN_ID,
    rpcUrl: import.meta.env.VITE_SEPOLIA_RPC_URL?.trim() || undefined,
    mockUSDCAddress: getAddress(mockUSDC),
    escrowAddress: getAddress(escrow),
  };
}

export function explorerAddress(address: Address): string {
  return `${SEPOLIA_EXPLORER_URL}/address/${address}`;
}

export function explorerTransaction(hash: `0x${string}`): string {
  return `${SEPOLIA_EXPLORER_URL}/tx/${hash}`;
}
