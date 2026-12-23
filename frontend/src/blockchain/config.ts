import canonicalDeployment from './phase3Deployment.json';
import registryManifest from '../../../contracts/deployments/sepolia/registry-manifest.json';
import phase1Manifest from '../../../contracts/deployments/sepolia/manifest.json';
import {getAddress, isAddress, type Address} from 'viem';
import {foundry, sepolia} from 'viem/chains';
import {currentRelease, v2Deployment, type Release} from './deployments';

export const SEPOLIA_CHAIN_ID = sepolia.id;
export const ANVIL_CHAIN_ID = 31337 as const;
export const SEPOLIA_EXPLORER_URL = sepolia.blockExplorers.default.url;

export function configuredChainId(): typeof SEPOLIA_CHAIN_ID | typeof ANVIL_CHAIN_ID | null {
  const configured = import.meta.env.DEV ? import.meta.env.VITE_ONCHAIN_CHAIN_ID?.trim() : undefined;
  if (!configured || configured === String(SEPOLIA_CHAIN_ID)) return SEPOLIA_CHAIN_ID;
  if (configured === String(ANVIL_CHAIN_ID) && import.meta.env.DEV) return ANVIL_CHAIN_ID;
  return null;
}

/**
 * True inside the web app and its tests: Vite always defines DEV. False in scripts run by Bun or Node, which were
 * written for v1. They stay on v1 unless they name a release (scripts/v1-pinning.test.ts); v2 tooling reads its own manifest.
 */
const runsInApp = () => typeof import.meta.env?.DEV === 'boolean';

/** Chain whose manifest ABIs this build uses; none outside the app. Unlike configuredChainId it is safe at module load outside Vite. */
export function manifestChainId(): number | null {
  if (!runsInApp()) return null;
  return import.meta.env?.DEV ? configuredChainId() : SEPOLIA_CHAIN_ID;
}

/** Release used when a caller names none: what the chain index marks as current, or v1 outside the app. */
export function defaultRelease(): Release {return runsInApp() ? currentRelease(configuredChainId()) : 'v1';}

export function chainForId(chainId: number) {
  if (chainId === SEPOLIA_CHAIN_ID) return sepolia;
  if (chainId === ANVIL_CHAIN_ID && (import.meta.env?.DEV ?? true)) return foundry;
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
  /** Registry that created the escrow; absent for the standalone Phase 1 escrow. Decides its release, see releases.ts. */
  registryAddress?: Address;
}

export interface RegistryConfig {
  chainId: typeof SEPOLIA_CHAIN_ID | typeof ANVIL_CHAIN_ID;
  rpcUrl?: string;
  registryAddress: Address;
  registryDeploymentBlock: bigint;
  mockUSDCAddress: Address;
  readOnly?: boolean;
}

export function escrowConfigForProject(registry: RegistryConfig, escrowAddress: Address): OnchainConfig {
  return {
    chainId: registry.chainId,
    rpcUrl: registry.rpcUrl,
    mockUSDCAddress: registry.mockUSDCAddress,
    escrowAddress,
    // Registry predates every escrow it creates. This is a safe lower bound for event paging.
    escrowDeploymentBlock: registry.registryDeploymentBlock,
    registryAddress: registry.registryAddress,
  };
}

const rpcOverride = () => import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_RPC_URL?.trim() || undefined : undefined;

/** Defaults to the release the chain index marks as current; pass 'v1' to keep reading a superseded deployment. */
export function readRegistryConfig(release: Release = defaultRelease()): RegistryConfig | null {
  const chainId = configuredChainId();
  if (release === 'v2') {
    const v2 = v2Deployment(chainId);
    return chainId && v2 ? {chainId, rpcUrl: rpcOverride(), registryAddress: v2.registry, registryDeploymentBlock: v2.registryBlock, mockUSDCAddress: v2.fundingToken} : null;
  }
  const registry = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_REGISTRY_ADDRESS?.trim() : canonicalDeployment.registry.address;
  const deploymentBlock = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK?.trim() : String(canonicalDeployment.registry.blockNumber);
  const token = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_MOCK_USDC_ADDRESS?.trim() : canonicalDeployment.fundingToken;
  if (!chainId || !isAddress(registry ?? '') || !isAddress(token ?? '') || !/^\d+$/.test(deploymentBlock ?? '')) return null;
  if (import.meta.env.DEV && chainId === SEPOLIA_CHAIN_ID
    && (getAddress(registry!) !== REMEDIATED_STACK.registry || getAddress(token!) !== REMEDIATED_STACK.token
      || BigInt(deploymentBlock!) !== BigInt(canonicalDeployment.registry.blockNumber))) return null;
  return {
    chainId,
    rpcUrl: import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_RPC_URL?.trim() || undefined : undefined,
    registryAddress: getAddress(registry),
    registryDeploymentBlock: BigInt(deploymentBlock!),
    mockUSDCAddress: getAddress(token),
  };
}

export function readOnchainConfig(): OnchainConfig | null {
  const chainId = configuredChainId();
  const mockUSDC = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_MOCK_USDC_ADDRESS?.trim() : phase1Manifest.contracts.mockUSDC.address;
  const escrow = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_ESCROW_ADDRESS?.trim() : phase1Manifest.contracts.milestoneEscrow.address;
  const deploymentBlock = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK?.trim() : String(phase1Manifest.contracts.milestoneEscrow.blockNumber);
  if (!chainId || !isAddress(mockUSDC ?? '') || !isAddress(escrow ?? '') || !/^\d+$/.test(deploymentBlock ?? '')) return null;

  return {
    chainId,
    rpcUrl: import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_RPC_URL?.trim() || undefined : undefined,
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

export interface ReviewerConfig extends RegistryConfig {
  stakingAddress: Address;
  coordinatorAddress: Address;
  coordinatorDeploymentBlock?: bigint;
}

// Production uses one verified post-HIGH-1 deployment; environment overrides are local only.
export function readReviewerConfig(release: Release = defaultRelease()): ReviewerConfig | null {
  const registry = readRegistryConfig(release);
  if (release === 'v2') {
    const v2 = v2Deployment(registry?.chainId);
    return registry && v2 ? {...registry, stakingAddress: v2.staking, coordinatorAddress: v2.coordinator, coordinatorDeploymentBlock: v2.coordinatorBlock} : null;
  }
  const staking = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS?.trim() : canonicalDeployment.reviewerStaking.address;
  const coordinator = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS?.trim() : canonicalDeployment.reviewCoordinator.address;
  const block = import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK?.trim() : String(canonicalDeployment.reviewCoordinator.blockNumber);
  if (!registry || !isAddress(staking ?? '') || !isAddress(coordinator ?? '')
    || /^0x0{40}$/i.test(staking!) || /^0x0{40}$/i.test(coordinator!)) return null;
  if (block && (!/^\d+$/.test(block) || BigInt(block) < registry.registryDeploymentBlock)) return null;
  if (registry.chainId === SEPOLIA_CHAIN_ID
    && (import.meta.env.DEV || getAddress(coordinator!) === REMEDIATED_STACK.coordinator || getAddress(staking!) === REMEDIATED_STACK.staking)
    && (registry.registryAddress !== REMEDIATED_STACK.registry || getAddress(staking!) !== REMEDIATED_STACK.staking || getAddress(coordinator!) !== REMEDIATED_STACK.coordinator
      || block !== String(canonicalDeployment.reviewCoordinator.blockNumber))) return null;
  return {...registry, stakingAddress: getAddress(staking!), coordinatorAddress: getAddress(coordinator!), coordinatorDeploymentBlock: block ? BigInt(block) : undefined};
}

// Shared with local migration guards and production transaction preparation.
export const REMEDIATED_STACK = {
  registry: getAddress(canonicalDeployment.registry.address),
  coordinator: getAddress(canonicalDeployment.reviewCoordinator.address),
  staking: getAddress(canonicalDeployment.reviewerStaking.address),
  token: getAddress(canonicalDeployment.fundingToken),
} as const;
export const HISTORICAL_PROJECT_D = '0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9';
export function readLegacyRegistryConfig(): RegistryConfig | null {
  if (configuredChainId() !== SEPOLIA_CHAIN_ID) return null;
  return {chainId: SEPOLIA_CHAIN_ID,
    rpcUrl: import.meta.env.DEV ? import.meta.env.VITE_SEPOLIA_RPC_URL?.trim() || undefined : undefined,
    registryAddress: getAddress(registryManifest.registry.address),
    registryDeploymentBlock: BigInt(registryManifest.registry.blockNumber),
    mockUSDCAddress: getAddress(registryManifest.fundingToken), readOnly: true};
}
export function projectIdentity(config: RegistryConfig, projectId: string): string {
  return `${config.chainId}:${config.registryAddress.toLowerCase()}:${projectId.toLowerCase()}`;
}
