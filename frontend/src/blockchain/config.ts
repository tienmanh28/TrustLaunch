import {getAddress, isAddress, type Address} from 'viem';
import {foundry, sepolia} from 'viem/chains';

export const SEPOLIA_CHAIN_ID = sepolia.id;
export const ANVIL_CHAIN_ID = foundry.id;
export const SEPOLIA_EXPLORER_URL = sepolia.blockExplorers.default.url;

export function configuredChainId(): typeof SEPOLIA_CHAIN_ID | typeof ANVIL_CHAIN_ID | null {
  const configured = import.meta.env.VITE_ONCHAIN_CHAIN_ID?.trim();
  if (!configured || configured === String(SEPOLIA_CHAIN_ID)) return SEPOLIA_CHAIN_ID;
  if (configured === String(ANVIL_CHAIN_ID) && import.meta.env.DEV) return ANVIL_CHAIN_ID;
  return null;
}

export function chainForId(chainId: number) {
  if (chainId === SEPOLIA_CHAIN_ID) return sepolia;
  if (chainId === ANVIL_CHAIN_ID) return foundry;
  throw new Error(`Unsupported chain ID: ${chainId}`);
}

export function chainLabel(chainId: number): string {
  return chainId === ANVIL_CHAIN_ID ? 'Anvil local' : 'Sepolia';
}

export interface OnchainConfig {
  chainId: typeof SEPOLIA_CHAIN_ID | typeof ANVIL_CHAIN_ID;
  rpcUrl?: string;
  mockUSDCAddress: Address;
  escrowAddress: Address;
  escrowDeploymentBlock: bigint;
}

export interface RegistryConfig {
  chainId: typeof SEPOLIA_CHAIN_ID | typeof ANVIL_CHAIN_ID;
  rpcUrl?: string;
  registryAddress: Address;
  registryDeploymentBlock: bigint;
  mockUSDCAddress: Address;
}

export function escrowConfigForProject(registry: RegistryConfig, escrowAddress: Address): OnchainConfig {
  return {
    chainId: registry.chainId,
    rpcUrl: registry.rpcUrl,
    mockUSDCAddress: registry.mockUSDCAddress,
    escrowAddress,
    // Registry predates every escrow it creates. This is a safe lower bound for event paging.
    escrowDeploymentBlock: registry.registryDeploymentBlock,
  };
}

export function readRegistryConfig(): RegistryConfig | null {
  const chainId = configuredChainId();
  const registry = import.meta.env.VITE_SEPOLIA_REGISTRY_ADDRESS?.trim();
  const deploymentBlock = import.meta.env.VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK?.trim();
  const token = import.meta.env.VITE_SEPOLIA_MOCK_USDC_ADDRESS?.trim();
  if (!chainId || !isAddress(registry ?? '') || !isAddress(token ?? '') || !/^\d+$/.test(deploymentBlock ?? '')) return null;
  return {
    chainId,
    rpcUrl: import.meta.env.VITE_SEPOLIA_RPC_URL?.trim() || undefined,
    registryAddress: getAddress(registry),
    registryDeploymentBlock: BigInt(deploymentBlock!),
    mockUSDCAddress: getAddress(token),
  };
}

export function readOnchainConfig(): OnchainConfig | null {
  const chainId = configuredChainId();
  const mockUSDC = import.meta.env.VITE_SEPOLIA_MOCK_USDC_ADDRESS?.trim();
  const escrow = import.meta.env.VITE_SEPOLIA_ESCROW_ADDRESS?.trim();
  const deploymentBlock = import.meta.env.VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK?.trim();
  if (!chainId || !isAddress(mockUSDC ?? '') || !isAddress(escrow ?? '') || !/^\d+$/.test(deploymentBlock ?? '')) return null;

  return {
    chainId,
    rpcUrl: import.meta.env.VITE_SEPOLIA_RPC_URL?.trim() || undefined,
    mockUSDCAddress: getAddress(mockUSDC),
    escrowAddress: getAddress(escrow),
    escrowDeploymentBlock: BigInt(deploymentBlock!),
  };
}

export function explorerAddress(address: Address): string {
  return `${SEPOLIA_EXPLORER_URL}/address/${address}`;
}

export function explorerTransaction(hash: `0x${string}`): string {
  return `${SEPOLIA_EXPLORER_URL}/tx/${hash}`;
}
