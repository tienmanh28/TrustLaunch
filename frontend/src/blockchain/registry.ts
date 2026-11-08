import {decodeErrorResult, encodeAbiParameters, getAddress, keccak256, parseAbi, toBytes, type Address, type Hex} from 'viem';

export const projectRegistryAbi = parseAbi([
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
  // Raised by the MilestoneEscrow constructor and bubbled up through createProject.
  'error DeadlineSpacingTooShort(uint256 index, uint256 required, uint256 actual)',
]);

export interface DeadlineSpacingIssue {index: number; required: bigint; actual: bigint}

/** Mirrors the MilestoneEscrow constructor: D[N+1] >= D[N] + 2*reviewPeriod + retryPeriod + 1. */
export function minimumNextMilestoneDeadline(previousDeadline: bigint, reviewPeriod: bigint, retryPeriod: bigint): bigint {
  return previousDeadline + 2n * reviewPeriod + retryPeriod + 1n;
}

/** First milestone whose deadline leaves too little room for the previous review+retry+review path. */
export function findDeadlineSpacingIssue(deadlines: bigint[], reviewPeriod: bigint, retryPeriod: bigint): DeadlineSpacingIssue | undefined {
  for (let index = 1; index < deadlines.length; index++) {
    const required = minimumNextMilestoneDeadline(deadlines[index - 1], reviewPeriod, retryPeriod);
    if (deadlines[index] < required) return {index, required, actual: deadlines[index]};
  }
  return undefined;
}

export function deadlineSpacingMessage(issue: DeadlineSpacingIssue): string {
  return `Cột mốc ${issue.index + 1} có hạn nộp quá sát cột mốc ${issue.index}: cần ít nhất ${issue.required} (Unix giây), hiện là ${issue.actual}, thiếu ${issue.required - issue.actual} giây. `
    + 'Khoảng cách phải đủ cho 2 lần đánh giá, 1 lần nộp lại và thêm 1 giây. Chưa gửi giao dịch.';
}

export class DeadlineSpacingError extends Error {
  constructor(public readonly issue: DeadlineSpacingIssue) {
    super(deadlineSpacingMessage(issue));
    this.name = 'DeadlineSpacingError';
  }
}

/** Finds a DeadlineSpacingTooShort revert anywhere in a (viem) error cause chain. */
export function decodeDeadlineSpacingError(error: unknown): DeadlineSpacingIssue | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 10 && current && typeof current === 'object'; depth++) {
    if (current instanceof DeadlineSpacingError) return current.issue;
    const item = current as {data?: unknown; raw?: unknown; cause?: unknown};
    const decoded = item.data && typeof item.data === 'object' ? item.data as {errorName?: unknown; args?: unknown} : undefined;
    if (decoded?.errorName === 'DeadlineSpacingTooShort' && Array.isArray(decoded.args)) return spacingIssueFromArgs(decoded.args);
    for (const hex of [item.raw, item.data]) {
      if (typeof hex !== 'string' || !/^0x[0-9a-fA-F]{8}/.test(hex)) continue;
      try {
        const result = decodeErrorResult({abi: projectRegistryAbi, data: hex as Hex});
        if (result.errorName === 'DeadlineSpacingTooShort') return spacingIssueFromArgs(result.args as readonly unknown[]);
      } catch { /* Not this error. */ }
    }
    current = item.cause;
  }
  return undefined;
}

function spacingIssueFromArgs(args: readonly unknown[]): DeadlineSpacingIssue | undefined {
  const [index, required, actual] = args;
  if (typeof index !== 'bigint' || typeof required !== 'bigint' || typeof actual !== 'bigint') return undefined;
  return {index: Number(index), required, actual};
}

const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function projectIdFor(creator: Address, slug: string): Hex {
  if (slug.length < 3 || slug.length > 64 || !VALID_SLUG.test(slug)) {
    throw new Error('Slug phải có 3–64 ký tự thường, số hoặc dấu gạch nối đơn ở giữa.');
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
    || creator.toLowerCase() === terms.reviewer.toLowerCase()) throw new Error('Reviewer phải khác creator và khác địa chỉ zero.');
  if (terms.fundingGoal < 1n || terms.fundingGoal > UINT128_MAX
    || terms.fundingDeadline <= now || terms.fundingDeadline > UINT64_MAX
    || terms.reviewPeriod < 1n || terms.reviewPeriod > UINT64_MAX
    || terms.retryPeriod < 1n || terms.retryPeriod > UINT64_MAX) {
    throw new Error('Mục tiêu funding hoặc thời hạn không hợp lệ.');
  }
  if (!metadataURI || toBytes(metadataURI).length > 256) throw new Error('Metadata URI phải dài 1–256 byte.');
  if (terms.milestones.length === 0 || terms.milestones.length !== metadata.milestones.length) {
    throw new Error('Số milestone không khớp metadata.');
  }
  let previousDeadline = terms.fundingDeadline;
  let total = 0n;
  const milestones = terms.milestones.map((milestone, index) => {
    if (milestone.allocation < 1n || milestone.submissionDeadline <= previousDeadline
      || milestone.submissionDeadline > UINT64_MAX) {
      throw new Error(`Milestone ${index} có allocation hoặc deadline không hợp lệ.`);
    }
    if (index > 0) {
      const required = minimumNextMilestoneDeadline(previousDeadline, terms.reviewPeriod, terms.retryPeriod);
      if (milestone.submissionDeadline < required) {
        throw new DeadlineSpacingError({index, required, actual: milestone.submissionDeadline});
      }
    }
    total += milestone.allocation;
    previousDeadline = milestone.submissionDeadline;
    return {...milestone, criteriaHash: keccak256(toBytes(metadata.milestones[index].criteria))};
  });
  if (total !== terms.fundingGoal) throw new Error('Tổng allocation phải bằng funding goal.');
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
    throw new Error('Metadata thiếu tiêu đề, mô tả hoặc tiêu chí milestone.');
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
    throw new Error('Metadata tại URI không khớp hash đã ghi trên chain.');
  }
  const parsed: unknown = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  if (!parsed || typeof parsed !== 'object') throw new Error('Metadata không hợp lệ.');
  const value = parsed as Partial<ProjectMetadata>;
  if (value.version !== 1 || typeof value.title !== 'string' || typeof value.description !== 'string'
    || !Array.isArray(value.milestones) || value.milestones.length === 0
    || value.milestones.some(item => !item || typeof item.criteria !== 'string')) {
    throw new Error('Metadata không đúng định dạng phiên bản 1.');
  }
  return value as ProjectMetadata;
}

export async function fetchVerifiedProjectMetadata(uri: string, expectedHash: Hex, allowLocalHttp = false): Promise<{metadata: ProjectMetadata; bytes: Uint8Array}> {
  const cid = uri.startsWith('ipfs://') ? uri.slice(7) : undefined;
  if (cid !== undefined && !/^(?:b[a-z2-7]{20,}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(cid)) {
    throw new Error('Metadata IPFS URI phải chứa CID file hợp lệ, không có path hoặc gateway URL.');
  }
  if (!cid) {
    let parsed: URL;
    try { parsed = new URL(uri); } catch { throw new Error('Metadata URI không hợp lệ.'); }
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
      throw new Error('Metadata URI phải dùng HTTPS hoặc IPFS; HTTP local chỉ dùng trên Anvil.');
    }
    if (privateHost && !localHttp) throw new Error('Metadata URI Sepolia không được trỏ tới localhost hoặc mạng riêng.');
  }
  const urls = cid ? [`https://gateway.pinata.cloud/ipfs/${cid}`, `https://ipfs.filebase.io/ipfs/${cid}`,
    `https://ipfs.io/ipfs/${cid}`, `https://dweb.link/ipfs/${cid}`] : [uri];
  let lastError: Error | undefined;
  for (const url of urls) {
    try {
      const response = await fetch(url, {signal: AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error(`Không tải được metadata: HTTP ${response.status}.`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > 1_000_000) throw new Error('Metadata vượt quá 1 MB.');
      // A received response with a wrong hash is an integrity failure, not a reason to silently try another gateway.
      return {metadata: verifyProjectMetadata(bytes, expectedHash), bytes};
    } catch (error) {
      if (error instanceof Error && /hash đã ghi trên chain|vượt quá 1 MB/.test(error.message)) throw error;
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }
  throw lastError ?? new Error('Không tải được metadata.');
}
