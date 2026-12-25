import {encodeAbiParameters, getAddress, keccak256, parseAbi, toBytes, type Address, type Hex} from 'viem';
import {clientError, hasErrorCode} from './clientError';
import {milestoneEscrowErrors} from './abi';
import {manifestChainId} from './config';
import {manifestAbi} from './deployments';
import {findScheduleIssue, ScheduleError} from './v2Rules';
import {PUBLIC_IPFS_GATEWAYS} from '../utils/ipfs';
import {messages} from '../i18n';

const t = () => messages('core').registry;

export const typedProjectRegistryAbi = parseAbi([
  'function fundingToken() view returns (address)',
  'function projectIdFor(address creator, string slug) pure returns (bytes32)',
  'function projectCount() view returns (uint256)',
  'function projectIdAt(uint256 index) view returns (bytes32)',
  'function getProject(bytes32 projectId) view returns ((address creator, address escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI))',
  'function projectIdByEscrow(address escrow) view returns (bytes32)',
  'function createProject((string slug, bytes32 metadataHash, string metadataURI, address reviewer, uint256 fundingGoal, uint64 fundingDeadline, uint64 reviewPeriod, uint64 retryPeriod, (uint256 allocation, uint64 submissionDeadline, bytes32 criteriaHash)[] milestones) input) returns (bytes32 projectId, address escrow)',
  'event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)',
  'error InvalidSlug()',
  'error InvalidMetadata()',
  'error DuplicateProject(bytes32 projectId)',
  'error UnknownProject(bytes32 projectId)',
  'error InvalidProjectIndex(uint256 index)',
  'error InvalidFundingToken()',
  // Raised by the MilestoneEscrow constructor and bubbled up through createProject.
  ...milestoneEscrowErrors,
]);
export const projectRegistryAbi = manifestAbi(manifestChainId(), 'ProjectRegistry', typedProjectRegistryAbi);

const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function projectIdFor(creator: Address, slug: string): Hex {
  if (slug.length < 3 || slug.length > 64 || !VALID_SLUG.test(slug)) {
    throw clientError('project_slug', t().slug);
  }
  const slugHash = keccak256(toBytes(slug));
  return keccak256(encodeAbiParameters(
    [{type: 'address'}, {type: 'bytes32'}],
    [getAddress(creator), slugHash],
  ));
}

export interface ProjectMetadata {
  version: 1;
  title: string;
  description: string;
  milestones: {criteria: string}[];
}

export interface ProjectTerms {
  slug: string;
  reviewer: Address;
  fundingGoal: bigint;
  fundingDeadline: bigint;
  reviewPeriod: bigint;
  retryPeriod: bigint;
  milestones: {allocation: bigint; submissionDeadline: bigint}[];
}

export interface RegistryCreateInput extends ProjectTerms {
  metadataHash: Hex;
  metadataURI: string;
  milestones: {allocation: bigint; submissionDeadline: bigint; criteriaHash: Hex}[];
}

const UINT64_MAX = (1n << 64n) - 1n;
const UINT128_MAX = (1n << 128n) - 1n;

export function buildRegistryCreateInput(
  creator: Address,
  terms: ProjectTerms,
  metadata: ProjectMetadata,
  metadataURI: string,
  now: bigint,
): RegistryCreateInput {
  projectIdFor(creator, terms.slug);
  if (terms.reviewer === '0x0000000000000000000000000000000000000000'
    || creator.toLowerCase() === terms.reviewer.toLowerCase()) throw clientError('project_reviewer', t().reviewer);
  if (terms.fundingGoal < 1n || terms.fundingGoal > UINT128_MAX
    || terms.fundingDeadline > UINT64_MAX
    || terms.reviewPeriod < 1n || terms.reviewPeriod > UINT64_MAX
    || terms.retryPeriod < 1n || terms.retryPeriod > UINT64_MAX) {
    throw clientError('project_terms', t().terms);
  }
  if (!metadataURI || toBytes(metadataURI).length > 256) throw clientError('metadata_link', t().uriLength);
  if (terms.milestones.length === 0 || terms.milestones.length !== metadata.milestones.length) {
    throw clientError('metadata_count', t().milestoneCount);
  }
  let total = 0n;
  const milestones = terms.milestones.map((milestone, index) => {
    if (milestone.allocation < 1n || milestone.submissionDeadline > UINT64_MAX) {
      throw new Error(t().milestoneTerms(index + 1));
    }
    total += milestone.allocation;
    return {...milestone, criteriaHash: keccak256(toBytes(metadata.milestones[index].criteria))};
  });
  const issue = findScheduleIssue({...terms, deadlines: terms.milestones.map(item => item.submissionDeadline)}, now);
  if (issue) throw new ScheduleError(issue);
  if (total !== terms.fundingGoal) throw clientError('project_total', t().allocationTotal);
  return {
    ...terms,
    metadataHash: prepareProjectMetadata(metadata).hash,
    metadataURI,
    milestones,
  };
}

export function prepareProjectMetadata(metadata: ProjectMetadata): {bytes: Uint8Array; hash: Hex; criteriaHashes: Hex[]} {
  if (metadata.version !== 1 || !metadata.title.trim() || !metadata.description.trim()
    || metadata.milestones.length === 0 || metadata.milestones.some(item => !item.criteria.trim())) {
    throw clientError('metadata_incomplete', t().metadataIncomplete);
  }
  const bytes = toBytes(JSON.stringify(metadata));
  return {
    bytes,
    hash: keccak256(bytes),
    criteriaHashes: metadata.milestones.map(item => keccak256(toBytes(item.criteria))),
  };
}

export function verifyProjectMetadata(bytes: Uint8Array, expectedHash: Hex): ProjectMetadata {
  if (keccak256(bytes).toLowerCase() !== expectedHash.toLowerCase()) {
    throw clientError('metadata_mismatch', t().metadataMismatch);
  }
  const parsed: unknown = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  if (!parsed || typeof parsed !== 'object') throw clientError('metadata_unusable', t().metadataInvalid);
  const value = parsed as Partial<ProjectMetadata>;
  if (value.version !== 1 || typeof value.title !== 'string' || typeof value.description !== 'string'
    || !Array.isArray(value.milestones) || value.milestones.length === 0
    || value.milestones.some(item => !item || typeof item.criteria !== 'string')) {
    throw clientError('metadata_unusable', t().metadataFormat);
  }
  return value as ProjectMetadata;
}

export async function fetchVerifiedProjectMetadata(uri: string, expectedHash: Hex, allowLocalHttp = false): Promise<{metadata: ProjectMetadata; bytes: Uint8Array}> {
  const cid = uri.startsWith('ipfs://') ? uri.slice(7) : undefined;
  if (cid !== undefined && !/^(?:b[a-z2-7]{20,}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(cid)) {
    throw clientError('metadata_link', t().ipfsUri);
  }
  if (!cid) {
    let parsed: URL;
    try { parsed = new URL(uri); } catch { throw clientError('metadata_link', t().uriInvalid); }
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
    const ipv4 = /^\d+\.\d+\.\d+\.\d+$/.test(hostname) ? hostname.split('.').map(Number) : undefined;
    const privateHost = hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')
      || hostname.startsWith('[')
      || (ipv4 && (ipv4[0] === 0 || ipv4[0] === 10 || ipv4[0] === 127
        || ipv4[0] === 169 && ipv4[1] === 254
        || ipv4[0] === 172 && ipv4[1] >= 16 && ipv4[1] <= 31
        || ipv4[0] === 192 && ipv4[1] === 168));
    const localHttp = allowLocalHttp && parsed.protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1');
    if (parsed.username || parsed.password || (parsed.protocol !== 'https:' && !localHttp)) {
      throw clientError('metadata_link', t().uriProtocol);
    }
    if (privateHost && !localHttp) throw clientError('metadata_link', t().uriPrivate);
  }
  const urls = cid ? PUBLIC_IPFS_GATEWAYS.map(base => `${base}${cid}`) : [uri];
  let lastError: Error | undefined;
  for (const url of urls) {
    try {
      const response = await fetch(url, {signal: AbortSignal.timeout(8000)});
      if (!response.ok) throw clientError('metadata_unread', t().metadataHttp(response.status));
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > 1_000_000) throw clientError('metadata_too_large', t().metadataTooLarge);
      // A received response with a wrong hash is an integrity failure, not a reason to silently try another gateway.
      return {metadata: verifyProjectMetadata(bytes, expectedHash), bytes};
    } catch (error) {
      if (hasErrorCode(error, 'metadata_mismatch', 'metadata_too_large')) throw error;
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }
  throw lastError ?? clientError('metadata_unread', t().metadataUnread);
}
