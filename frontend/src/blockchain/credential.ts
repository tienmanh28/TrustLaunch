import {createWalletClient, getAddress, isAddress, keccak256, parseAbi, zeroAddress, type Address, type Hash, type PublicClient} from 'viem';
import {credentialIssueOutcome} from './actionOutcome';
import {isPortfolioPublic, presentationMode} from '../app/presentation';
import {chainForId, configuredChainId, defaultRelease, manifestChainId, readReviewerConfig, type ReviewerConfig} from './config';
import {manifestAbi, v2Deployment, type Release} from './deployments';
import {sameAddress} from './reviewModel';
import {runTransaction, simulateBeforeSubmission, WrongNetworkError} from './transactions';
import type {TransactionUpdate} from './types';
import {inspectProvider, selectWalletProvider, sessionWalletTransport, type SelectedWalletProvider} from './walletProvider';
import {reconnectWallet} from './walletReconnect';

// Mirrors contracts/src/CredentialNFT.sol (checked against the source by credential.test.ts).
export const typedCredentialNftAbi = parseAbi([
  'function coordinator() view returns (address)',
  'function registry() view returns (address)',
  'function isIssued(bytes32 projectId) view returns (bool)',
  'function tokenIdFor(bytes32 projectId) view returns (uint256)',
  'function credentialOf(uint256 tokenId) view returns ((bytes32 projectId, address escrow, address creator, uint128 fundingGoal, uint32 milestoneCount, uint64 issuedAtBlock))',
  'function issue(bytes32 projectId) returns (uint256 tokenId)',
  'event CredentialIssued(uint256 indexed tokenId, bytes32 indexed projectId, address indexed creator, address escrow, uint256 fundingGoal, uint256 milestoneCount, uint256 issuedAtBlock)',
  'error InvalidCoordinator()',
  'error RegistryBindingMismatch(bytes32 projectId)',
  'error ReviewerNotCoordinator(bytes32 projectId, address reviewer)',
  'error ProjectNotCompleted(bytes32 projectId, uint8 state)',
  'error CreatorMismatch(bytes32 projectId, address registryCreator, address escrowCreator)',
  'error CredentialNonTransferable()',
  'error ERC721InvalidSender(address sender)',
]);
export const credentialNftAbi = manifestAbi(manifestChainId(), 'CredentialNFT', typedCredentialNftAbi);
const escrowCredentialAbi = parseAbi([
  'function projectState() view returns (uint8)',
  'function reviewer() view returns (address)',
]);
const COMPLETED = 3;

export type CredentialConfig = Readonly<{chainId: number; credentialAddress: Address; registryAddress: Address; coordinatorAddress: Address;
  readOnly?: true; runtimeHashes?: readonly {address: Address; hash: Hash}[]}>;

/**
 * CredentialNFT v1 is deployed on Sepolia (0xF4AC81A27e1112130D11d332b80D065742deC9a5, see .env.example), but no
 * mint-enabled production build wires this v1 configuration. Outside development with an explicit
 * VITE_CREDENTIAL_NFT_ADDRESS it stays null. Owner review reads use a separately verified read-only profile.
 */
export function credentialConfigFrom(env: {dev: boolean; portfolio: boolean; address?: string}, reviewer: ReviewerConfig | null): CredentialConfig | null {
  if (!env.dev || env.portfolio || !reviewer) return null;
  const value = env.address?.trim();
  if (!value || !isAddress(value) || getAddress(value) === zeroAddress) return null;
  return Object.freeze({chainId: reviewer.chainId, credentialAddress: getAddress(value), registryAddress: reviewer.registryAddress, coordinatorAddress: reviewer.coordinatorAddress});
}

/** v2 comes from the deployment manifest, bound to the v2 Registry and Coordinator. The public website never gets this mint config. */
function v2CredentialConfig(): CredentialConfig | null {
  const v2 = v2Deployment(configuredChainId());
  if (!v2 || presentationMode() !== 'full-dapp') return null;
  return Object.freeze({chainId: v2.chainId, credentialAddress: v2.credential, registryAddress: v2.registry, coordinatorAddress: v2.coordinator});
}

export function readCredentialConfig(release: Release = defaultRelease()): CredentialConfig | null {
  if (release === 'v2') return v2CredentialConfig();
  return credentialConfigFrom({dev: import.meta.env.DEV, portfolio: isPortfolioPublic(), address: import.meta.env.VITE_CREDENTIAL_NFT_ADDRESS}, readReviewerConfig('v1'));
}

export type CredentialSnapshot = {projectId: Hash; escrow: Address; creator: Address; fundingGoal: bigint; milestoneCount: number; issuedAtBlock: bigint};
export type CredentialStatus =
  | {kind: 'issued'; tokenId: bigint; credential: CredentialSnapshot; blockNumber: bigint}
  | {kind: 'eligible'; tokenId: bigint; blockNumber: bigint}
  /** Ineligible for issue() at this block: not Completed (Funding/Active/Refundable) or not reviewed by the pinned Coordinator. */
  | {kind: 'ineligible'; blockNumber: bigint; reason: CredentialIneligibleReason; projectState: number}
  /** The configured address is not a CredentialNFT bound to this Registry and Coordinator: show nothing. */
  | {kind: 'unbound'};

export type CredentialIneligibleReason = 'not-completed' | 'reviewer-not-coordinator';
export type CredentialReadClient = Pick<PublicClient, 'getBlockNumber' | 'getCode' | 'readContract'> & Partial<Pick<PublicClient, 'getChainId'>>;
/**
 * blockNumber: read at a caller's snapshot block (the dashboard pins its whole portfolio to one block).
 * creator: the Registry creator; an issued snapshot naming anyone else is treated as unbound (never shown as verified).
 */
export type CredentialReadOptions = {blockNumber?: bigint; creator?: Address};

/** One pinned block for every read. Mirrors issue()'s eligibility so the UI never offers a call that must revert. */
export async function readCredentialStatus(client: CredentialReadClient, config: CredentialConfig, projectId: Hash, escrow: Address,
  options: CredentialReadOptions = {}): Promise<CredentialStatus> {
  const blockNumber = options.blockNumber ?? await client.getBlockNumber();
  if (config.readOnly) {
    if (!client.getChainId || await client.getChainId() !== config.chainId || config.runtimeHashes?.length !== 4)
      throw new Error('Không xác minh được chain hoặc hồ sơ bytecode CredentialNFT.');
    const matches = await Promise.all(config.runtimeHashes.map(async entry => {
      const runtime = await client.getCode({address: entry.address, blockNumber});
      return !!runtime && runtime !== '0x' && keccak256(runtime) === entry.hash;
    }));
    if (matches.some(match => !match)) return {kind: 'unbound'};
  }
  const code = await client.getCode({address: config.credentialAddress, blockNumber});
  if (!code || code === '0x') return {kind: 'unbound'};
  const at = {address: config.credentialAddress, abi: credentialNftAbi, blockNumber} as const;
  const [registry, coordinator] = await Promise.all([
    client.readContract({...at, functionName: 'registry'}),
    client.readContract({...at, functionName: 'coordinator'}),
  ]);
  if (!sameAddress(registry, config.registryAddress) || !sameAddress(coordinator, config.coordinatorAddress)) return {kind: 'unbound'};
  const [issued, tokenId] = await Promise.all([
    client.readContract({...at, functionName: 'isIssued', args: [projectId]}),
    client.readContract({...at, functionName: 'tokenIdFor', args: [projectId]}),
  ]);
  if (issued) {
    const c = await client.readContract({...at, functionName: 'credentialOf', args: [tokenId]});
    if (c.projectId.toLowerCase() !== projectId.toLowerCase() || !sameAddress(c.escrow, escrow)
      || (options.creator !== undefined && !sameAddress(c.creator, options.creator))) return {kind: 'unbound'};
    return {kind: 'issued', tokenId, blockNumber, credential: {projectId: c.projectId, escrow: c.escrow, creator: c.creator,
      fundingGoal: c.fundingGoal, milestoneCount: Number(c.milestoneCount), issuedAtBlock: c.issuedAtBlock}};
  }
  const [state, reviewer] = await Promise.all([
    client.readContract({address: escrow, abi: escrowCredentialAbi, functionName: 'projectState', blockNumber}),
    client.readContract({address: escrow, abi: escrowCredentialAbi, functionName: 'reviewer', blockNumber}),
  ]);
  if (state !== COMPLETED) return {kind: 'ineligible', blockNumber, reason: 'not-completed', projectState: Number(state)};
  if (!sameAddress(reviewer, config.coordinatorAddress)) return {kind: 'ineligible', blockNumber, reason: 'reviewer-not-coordinator', projectState: Number(state)};
  return {kind: 'eligible', tokenId, blockNumber};
}

export class CredentialPreflightError extends Error {}

/** Permissionless issue(): fresh eligibility, wallet/session re-checks, simulation at the read block, canonical receipt. */
export async function executeIssue(client: PublicClient, config: CredentialConfig, selected: SelectedWalletProvider, account: Address,
  projectId: Hash, escrow: Address, onUpdate: (update: TransactionUpdate) => void, sessionValid: () => boolean = () => true) {
  if (config.readOnly) throw new CredentialPreflightError('CredentialNFT production chỉ đọc; mint chưa được mở.');
  const verify = async () => {
    if (!sessionValid()) throw new CredentialPreflightError('Ví đã đổi phiên. Chuẩn bị lại trước khi ký.');
    const current = await selectWalletProvider(config.chainId, selected);
    if (current.provider !== selected.provider) throw new CredentialPreflightError('Ví đã đổi provider. Đọc lại từ chain.');
    const diagnostic = await inspectProvider(selected, config.chainId);
    if (diagnostic.detectedChainId !== config.chainId) throw new WrongNetworkError(config.chainId, diagnostic.detectedChainId ?? 0);
    if (!sameAddress(diagnostic.account, account) || !sessionValid()) throw new CredentialPreflightError('Ví đã đổi account hoặc phiên. Chuẩn bị lại.');
  };
  await verify();
  const fresh = await readCredentialStatus(client, config, projectId, escrow);
  if (fresh.kind === 'issued') throw new CredentialPreflightError('Credential đã được cấp cho dự án này; không gửi lại.');
  if (fresh.kind !== 'eligible') throw new CredentialPreflightError('Dự án hiện không đủ điều kiện nhận credential.');
  await verify();
  const wallet = createWalletClient({chain: chainForId(config.chainId), transport: sessionWalletTransport(selected.provider, sessionValid)});
  return runTransaction({expectedChainId: config.chainId, getChainId: () => wallet.getChainId(), onUpdate,
    outcome: credentialIssueOutcome(config.credentialAddress, credentialNftAbi, projectId),
    prepareSignature: async () => {
      const simulation = await simulateBeforeSubmission(() => client.simulateContract({account, address: config.credentialAddress,
        abi: credentialNftAbi, functionName: 'issue', args: [projectId], blockNumber: fresh.blockNumber}));
      await verify();
      return () => wallet.writeContract(simulation.request as never);
    },
    waitForReceipt: async hash => {
      const receipt = await client.waitForTransactionReceipt({hash});
      if (typeof receipt.blockNumber !== 'bigint' || receipt.blockNumber < 0n
        || typeof receipt.blockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(receipt.blockHash)) throw new Error('Receipt chưa có block xác minh được.');
      const canonical = await client.getBlock({blockNumber: receipt.blockNumber});
      if (!canonical.hash || canonical.hash.toLowerCase() !== receipt.blockHash.toLowerCase()) throw new Error('Receipt chưa nằm trên chain canonical.');
      return receipt;
    }});
}

/** Explicit, user-initiated connect for the Mint button (permission request only on click). */
export async function connectCredentialWallet(chainId: number, previous?: SelectedWalletProvider): Promise<{selected: SelectedWalletProvider; account: Address}> {
  const selected = await selectWalletProvider(chainId, previous);
  await reconnectWallet(async () => selected, chainId);
  const diagnostic = await inspectProvider(selected, chainId);
  if (diagnostic.detectedChainId !== chainId) throw new WrongNetworkError(chainId, diagnostic.detectedChainId ?? 0);
  if (!diagnostic.account) throw new CredentialPreflightError('Ví chưa cấp quyền account cho website.');
  return {selected, account: diagnostic.account};
}
