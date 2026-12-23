/** v2 deployment and demo queue: pure plan, fee rules, wallet rules and HTTP boundary.
 * Shared by the local signing server, its page, the rehearsal and the tests. Nothing here signs or sends. */
import {decodeEventLog, decodeFunctionResult, encodeDeployData, encodeFunctionData, formatEther, getAddress, keccak256, toBytes, zeroHash,
  type Abi, type Address, type Hex} from 'viem';

export type Role = 'deployer' | 'creator' | 'reviewer';
export type Mode = 'FORK' | 'LIVE';
export type ContractName = 'V2CoreDeployment' | 'ProjectRegistry' | 'ReviewCoordinator' | 'ReviewerStaking' | 'CredentialNFT' | 'MilestoneEscrow' | 'MockUSDC';
export type Artifact = {abi: Abi; bytecode: Hex};
export type Artifacts = Record<ContractName, Artifact>;
export type ChainConfig = {
  name: string; explorer: string; rpcs: string[]; fundingToken: Address; v1Manifest?: string;
  /** `code`: what eth_getCode must return for the wallet, `0x` or its reviewed EIP-7702 delegation. */
  roles: Record<Role, {address: Address; startNonce: number; code: Hex}>;
  limits: {minTipWei: string; maxFeePerGasWei: string; confirmations: number; maxHeadLagBlocks: number; maxHeadAgeSeconds: number; releaseAfterSeconds: number};
};
export type Demo = {
  slug: string; goal: string; fundingDays: number; firstDeadlineDaysAfterFunding: number; reviewPeriodSeconds: number; retryPeriodSeconds: number;
  reviewBudget: string; stake: string; metadataHash: Hex; metadataURI: string; criteriaHash: Hex; evidenceHash: Hex; evidenceURI: string; rationaleHash: Hex;
};
/** Addresses and ids learned from receipts (or read from chain when someone else made an open call), never predicted. */
export type ValueKey = 'helper' | 'registry' | 'coordinator' | 'staking' | 'nft' | 'projectId' | 'escrow' | 'proposalId' | 'reviewId' | 'tokenId';
export type Values = Partial<Record<ValueKey, string>>;
/** `observed` holds the reads a step asks for with `observe`, by function name: values the calldata depends on, identical on both RPCs. */
export type PlanContext = {chain: ChainConfig; artifacts: Artifacts; demo: Demo; values: Values; timestamp: number; observed?: Record<string, string>};
/** One public read whose decoded result must equal `expected` on both RPCs. `min` means "at least". `orLater` lists the states that an
 * open call by a stranger can reach from `expected`. `fixed` marks a value no transaction can change: a wrong one means wrong bytecode. */
export type Expectation = {label: string; contract: ContractName; to: string; fn: string; args?: unknown[]; field?: string; expected: string; min?: boolean; orLater?: string[]; fixed?: boolean};
export type Log = {address: string; topics: Hex[]; data: Hex};
export type Built = {to: Address | null; data: Hex; args: [string, string][]};
export type StepDefinition = {
  id: string; role: Role; optional?: boolean; title: string; contract: ContractName; fn: string;
  /** Current chain state that `build` needs. Read again for every check, so a change also changes the reviewed content. */
  observe?: (c: PlanContext) => Expectation[];
  build: (c: PlanContext) => Built;
  before?: (c: PlanContext) => Expectation[];
  after?: (c: PlanContext) => Expectation[];
  learn?: (c: PlanContext, receipt: {contractAddress?: string | null; logs: Log[]}) => Values;
  /** Set only where the contract lets any account make the call. `reached` proves that someone already did; `value` is read from
   * chain when the result carries one. The queue then moves on without a signature. */
  anyone?: {reached: (c: PlanContext) => Expectation[]; value?: (c: PlanContext) => {key: ValueKey; read: Expectation}};
};

export const PORT = 4339;
export const need = (c: {values: Values}, key: ValueKey) => {
  const value = c.values[key];
  if (!value) throw Error(`Chưa có giá trị "${key}" từ bước trước`);
  return value;
};
const at = (c: {values: Values}, key: ValueKey) => getAddress(need(c, key));
const role = (c: PlanContext, r: Role) => getAddress(c.chain.roles[r].address);
const goal = (c: PlanContext) => BigInt(c.demo.goal);
/** Anyone may contribute, so the queue pays only what is still missing. The contract refuses anything above the goal. */
const contributed = (c: PlanContext) => {
  const value = c.observed?.totalContributed;
  if (value === undefined) throw Error('Chưa đọc được số vốn đã góp');
  return BigInt(value);
};
const missing = (c: PlanContext) => {
  const left = goal(c) - contributed(c);
  if (left <= 0n) throw Error('Dự án đã đủ vốn do người khác góp. Không cần ký; hàng đợi tự sang bước sau.');
  return left;
};
const call = (c: PlanContext, contract: ContractName, to: Address, functionName: string, args: [string, unknown][]): Built => ({
  to, data: encodeFunctionData({abi: c.artifacts[contract].abi, functionName, args: args.map(([, value]) => value)}), args: args.map(([name, value]) => [name, String(value)]),
});

export function eventFrom(c: PlanContext, contract: ContractName, address: string, eventName: string, logs: Log[]): Record<string, unknown> {
  const found = logs.filter(log => log.address.toLowerCase() === address.toLowerCase()).flatMap(log => {
    try {
      const event = decodeEventLog({abi: c.artifacts[contract].abi, topics: log.topics as [Hex, ...Hex[]], data: log.data});
      return event.eventName === eventName ? [event.args as unknown as Record<string, unknown>] : [];
    } catch {return [];}
  });
  if (found.length !== 1) throw Error(`Receipt phải có đúng một sự kiện ${eventName}, thấy ${found.length}`);
  return found[0];
}

export function projectInput(c: PlanContext) {
  const hour = 3600, day = 86_400;
  const fundingDeadline = Math.floor(c.timestamp / hour) * hour + c.demo.fundingDays * day;
  return {slug: c.demo.slug, metadataHash: c.demo.metadataHash, metadataURI: c.demo.metadataURI, reviewer: at(c, 'coordinator'), fundingGoal: goal(c),
    fundingDeadline: BigInt(fundingDeadline), reviewPeriod: BigInt(c.demo.reviewPeriodSeconds), retryPeriod: BigInt(c.demo.retryPeriodSeconds),
    milestones: [{allocation: goal(c), submissionDeadline: BigInt(fundingDeadline + c.demo.firstDeadlineDaysAfterFunding * day), criteriaHash: c.demo.criteriaHash}]};
}
export const projectIdOf = (c: PlanContext) => need(c, 'projectId') as Hex;

const usdc = (c: PlanContext) => getAddress(c.chain.fundingToken);
const allowance = (c: PlanContext, owner: Role, spender: ValueKey, amount: bigint): Expectation =>
  ({label: `allowance ${owner} → ${spender}`, contract: 'MockUSDC', to: usdc(c), fn: 'allowance', args: [role(c, owner), at(c, spender)], expected: String(amount), min: true});
const balance = (c: PlanContext, owner: Role, amount: bigint): Expectation =>
  ({label: `số dư mUSDC của ${owner}`, contract: 'MockUSDC', to: usdc(c), fn: 'balanceOf', args: [role(c, owner)], expected: String(amount), min: true});
const escrow = (c: PlanContext, fn: string, expected: unknown, args: unknown[] = [], field?: string): Expectation =>
  ({label: `Escrow.${fn}${field ? `.${field}` : ''}`, contract: 'MilestoneEscrow', to: at(c, 'escrow'), fn, args, field, expected: String(expected)});
const read = (c: PlanContext, contract: ContractName, key: ValueKey, fn: string, expected: unknown, args: unknown[] = [], field?: string): Expectation =>
  ({label: `${contract}.${fn}${field ? `.${field}` : ''}`, contract, to: at(c, key), fn, args, field, expected: String(expected)});

const fixed = (list: Expectation[]): Expectation[] => list.map(e => ({...e, fixed: true}));
/** Active, or already Completed by later steps. */
const active = (c: PlanContext): Expectation => ({...escrow(c, 'projectState', 1), orLater: ['3']});
/** The Escrow this session recorded is still the one the Registry knows. A deep reorg can give our slug another Escrow address. */
const ownEscrow = (c: PlanContext) => read(c, 'ProjectRegistry', 'registry', 'getProject', at(c, 'escrow'), [projectIdOf(c)], 'escrow');
/** The seven links between the v2 contracts, plus the helper's own record. */
export const coreLinks = (c: PlanContext): Expectation[] => fixed([
  read(c, 'ProjectRegistry', 'registry', 'fundingToken', usdc(c)),
  read(c, 'ReviewCoordinator', 'coordinator', 'registry', at(c, 'registry')),
  read(c, 'ReviewCoordinator', 'coordinator', 'token', usdc(c)),
  read(c, 'ReviewCoordinator', 'coordinator', 'staking', at(c, 'staking')),
  read(c, 'ReviewerStaking', 'staking', 'coordinator', at(c, 'coordinator')),
  read(c, 'ReviewerStaking', 'staking', 'token', usdc(c)),
  read(c, 'V2CoreDeployment', 'helper', 'registry', at(c, 'registry')),
  read(c, 'V2CoreDeployment', 'helper', 'coordinator', at(c, 'coordinator')),
  read(c, 'V2CoreDeployment', 'helper', 'staking', at(c, 'staking')),
]);
export const nftLinks = (c: PlanContext): Expectation[] => fixed([
  read(c, 'CredentialNFT', 'nft', 'coordinator', at(c, 'coordinator')),
  read(c, 'CredentialNFT', 'nft', 'registry', at(c, 'registry')),
]);

const approve = (id: string, who: Role, spender: ValueKey, spenderName: string, amount: (c: PlanContext) => bigint, first: (c: PlanContext) => Expectation[] = () => []): StepDefinition => ({
  id, role: who, title: `Cho ${spenderName} dùng mUSDC`, contract: 'MockUSDC', fn: 'approve',
  build: c => call(c, 'MockUSDC', usdc(c), 'approve', [['spender', at(c, spender)], ['amount', amount(c)]]),
  before: c => [...first(c), balance(c, who, amount(c))],
  after: c => [allowance(c, who, spender, amount(c))],
});
const faucet = (id: string, who: Role, atLeast: (c: PlanContext) => bigint): StepDefinition => ({
  id, role: who, title: 'Nhận mUSDC thử nghiệm từ faucet', contract: 'MockUSDC', fn: 'faucet',
  build: c => call(c, 'MockUSDC', usdc(c), 'faucet', []),
  after: c => [balance(c, who, atLeast(c))],
});

/** Order of docs/V2_SPEC.vi.md §5.2 with the atomic core deployment: 18 required signatures, then 2 optional ones. */
export const STEPS: readonly StepDefinition[] = [
  {id: 'deploy-core', role: 'deployer', title: 'Deploy ProjectRegistry, ReviewCoordinator và ReviewerStaking trong một giao dịch', contract: 'V2CoreDeployment', fn: 'constructor',
    build: c => ({to: null, data: encodeDeployData({...c.artifacts.V2CoreDeployment, args: [usdc(c)]}), args: [['fundingToken', usdc(c)]]}),
    before: c => [{label: 'MockUSDC.decimals', contract: 'MockUSDC', to: usdc(c), fn: 'decimals', expected: '6'}],
    learn: (c, receipt) => {
      const helper = getAddress(receipt.contractAddress!);
      const event = eventFrom(c, 'V2CoreDeployment', helper, 'V2CoreDeployed', receipt.logs);
      return {helper, registry: String(event.registry), coordinator: String(event.coordinator), staking: String(event.staking)};
    },
    after: coreLinks},
  {id: 'deploy-nft', role: 'deployer', title: 'Deploy CredentialNFT', contract: 'CredentialNFT', fn: 'constructor',
    build: c => ({to: null, data: encodeDeployData({...c.artifacts.CredentialNFT, args: [at(c, 'coordinator')]}), args: [['coordinator', at(c, 'coordinator')]]}),
    before: coreLinks,
    learn: (_, receipt) => ({nft: getAddress(receipt.contractAddress!)}),
    after: nftLinks},
  {id: 'create-project', role: 'creator', title: 'Tạo dự án demo (một milestone)', contract: 'ProjectRegistry', fn: 'createProject',
    build: c => {
      const input = projectInput(c);
      return {to: at(c, 'registry'), data: encodeFunctionData({abi: c.artifacts.ProjectRegistry.abi, functionName: 'createProject', args: [input]}),
        args: [...Object.entries(input).filter(([k]) => k !== 'milestones').map(([k, v]): [string, string] => [k, /Deadline$/.test(k) ? `${v} (${new Date(Number(v) * 1000).toISOString()})` : String(v)]),
          ...Object.entries(input.milestones[0]).map(([k, v]): [string, string] => [`milestones[0].${k}`, /Deadline$/.test(k) ? `${v} (${new Date(Number(v) * 1000).toISOString()})` : String(v)])]};
    },
    before: c => [...coreLinks(c), ...nftLinks(c)],
    learn: (c, receipt) => {
      const event = eventFrom(c, 'ProjectRegistry', at(c, 'registry'), 'ProjectCreated', receipt.logs);
      if (getAddress(String(event.creator)) !== role(c, 'creator')) throw Error('ProjectCreated có creator khác ví creator');
      return {projectId: String(event.projectId), escrow: String(event.escrow)};
    },
    after: c => [escrow(c, 'reviewer', at(c, 'coordinator')), escrow(c, 'enrollmentRegistry', at(c, 'registry')), escrow(c, 'creator', role(c, 'creator')),
      escrow(c, 'fundingToken', usdc(c)), escrow(c, 'fundingGoal', goal(c)), escrow(c, 'projectState', 0),
      read(c, 'ProjectRegistry', 'registry', 'getProject', at(c, 'escrow'), [projectIdOf(c)], 'escrow'), read(c, 'ProjectRegistry', 'registry', 'getProject', role(c, 'creator'), [projectIdOf(c)], 'creator')]},
  approve('approve-budget', 'creator', 'coordinator', 'ReviewCoordinator', c => BigInt(c.demo.reviewBudget), c => [ownEscrow(c)]),
  {id: 'register-project', role: 'creator', title: 'Đăng ký dự án với ReviewCoordinator và nạp ngân sách review', contract: 'ReviewCoordinator', fn: 'registerProject',
    build: c => call(c, 'ReviewCoordinator', at(c, 'coordinator'), 'registerProject', [['projectId', projectIdOf(c)]]),
    before: c => [ownEscrow(c), allowance(c, 'creator', 'coordinator', BigInt(c.demo.reviewBudget)), escrow(c, 'projectState', 0)],
    after: c => [read(c, 'ReviewCoordinator', 'coordinator', 'isEnrolledEscrow', true, [at(c, 'escrow')])]},
  faucet('faucet-contributor', 'deployer', goal),
  approve('approve-contribution', 'deployer', 'escrow', 'Escrow', goal, c => [ownEscrow(c)]),
  {id: 'contribute', role: 'deployer', title: 'Góp đủ vốn cho dự án', contract: 'MilestoneEscrow', fn: 'contribute',
    observe: c => [escrow(c, 'totalContributed', '')],
    build: c => call(c, 'MilestoneEscrow', at(c, 'escrow'), 'contribute', [['requestedAmount', missing(c)]]),
    before: c => [ownEscrow(c), balance(c, 'deployer', missing(c)), allowance(c, 'deployer', 'escrow', missing(c)), escrow(c, 'projectState', 0), escrow(c, 'totalContributed', contributed(c))],
    after: c => [escrow(c, 'totalContributed', goal(c))],
    anyone: {reached: c => [escrow(c, 'totalContributed', goal(c))]}},
  {id: 'activate-project', role: 'deployer', title: 'Kích hoạt dự án', contract: 'MilestoneEscrow', fn: 'activateProject',
    build: c => call(c, 'MilestoneEscrow', at(c, 'escrow'), 'activateProject', []),
    before: c => [escrow(c, 'projectState', 0), escrow(c, 'totalContributed', goal(c)), read(c, 'ReviewCoordinator', 'coordinator', 'isEnrolledEscrow', true, [at(c, 'escrow')])],
    after: c => [active(c)],
    anyone: {reached: c => [active(c)]}},
  faucet('faucet-reviewer', 'reviewer', c => BigInt(c.demo.stake)),
  approve('approve-stake', 'reviewer', 'staking', 'ReviewerStaking', c => BigInt(c.demo.stake)),
  {id: 'stake', role: 'reviewer', title: 'Reviewer đặt cọc', contract: 'ReviewerStaking', fn: 'stake',
    build: c => call(c, 'ReviewerStaking', at(c, 'staking'), 'stake', [['amount', BigInt(c.demo.stake)]]),
    before: c => [allowance(c, 'reviewer', 'staking', BigInt(c.demo.stake)), read(c, 'ReviewerStaking', 'staking', 'principal', 0, [role(c, 'reviewer')])],
    after: c => [read(c, 'ReviewerStaking', 'staking', 'principal', c.demo.stake, [role(c, 'reviewer')]), read(c, 'ReviewerStaking', 'staking', 'isEligible', true, [role(c, 'reviewer')])]},
  {id: 'submit-evidence', role: 'creator', title: 'Nộp bằng chứng milestone 1', contract: 'MilestoneEscrow', fn: 'submitEvidence',
    build: c => call(c, 'MilestoneEscrow', at(c, 'escrow'), 'submitEvidence', [['milestoneId', 0n], ['evidenceHash', c.demo.evidenceHash], ['evidenceURI', c.demo.evidenceURI]]),
    before: c => [escrow(c, 'projectState', 1), escrow(c, 'getMilestone', 1, [0n], 'state')],
    after: c => [escrow(c, 'getMilestone', 2, [0n], 'state'), escrow(c, 'getMilestone', c.demo.evidenceHash, [0n], 'evidenceHash')]},
  {id: 'propose-review', role: 'creator', title: 'Mời reviewer chấm milestone 1', contract: 'ReviewCoordinator', fn: 'proposeReview',
    build: c => call(c, 'ReviewCoordinator', at(c, 'coordinator'), 'proposeReview', [['projectId', projectIdOf(c)], ['milestoneId', 0n], ['proposedReviewer', role(c, 'reviewer')]]),
    before: c => [escrow(c, 'getMilestone', 2, [0n], 'state'), read(c, 'ReviewerStaking', 'staking', 'isEligible', true, [role(c, 'reviewer')]),
      read(c, 'ReviewCoordinator', 'coordinator', 'getProject', zeroHash, [projectIdOf(c)], 'openProposal')],
    learn: (c, receipt) => {
      const event = eventFrom(c, 'ReviewCoordinator', at(c, 'coordinator'), 'ReviewProposed', receipt.logs);
      return {proposalId: String(event.proposalId), reviewId: String(event.reviewId)};
    },
    after: c => [read(c, 'ReviewCoordinator', 'coordinator', 'getProject', need(c, 'proposalId'), [projectIdOf(c)], 'openProposal')]},
  {id: 'accept-review', role: 'reviewer', title: 'Reviewer nhận việc chấm', contract: 'ReviewCoordinator', fn: 'acceptReview',
    build: c => call(c, 'ReviewCoordinator', at(c, 'coordinator'), 'acceptReview', [['proposalId', need(c, 'proposalId')]]),
    before: c => [read(c, 'ReviewCoordinator', 'coordinator', 'getProject', need(c, 'proposalId'), [projectIdOf(c)], 'openProposal')],
    after: c => [read(c, 'ReviewCoordinator', 'coordinator', 'getReview', 1, [need(c, 'reviewId')], 'state')]},
  {id: 'record-decision', role: 'reviewer', title: 'Reviewer duyệt milestone 1', contract: 'ReviewCoordinator', fn: 'recordDecision',
    build: c => call(c, 'ReviewCoordinator', at(c, 'coordinator'), 'recordDecision', [['reviewId', need(c, 'reviewId')], ['approved', true], ['rationaleHash', c.demo.rationaleHash]]),
    before: c => [read(c, 'ReviewCoordinator', 'coordinator', 'getReview', 1, [need(c, 'reviewId')], 'state'), escrow(c, 'getMilestone', c.demo.evidenceHash, [0n], 'evidenceHash')],
    after: c => [read(c, 'ReviewCoordinator', 'coordinator', 'getReview', 2, [need(c, 'reviewId')], 'state'),
      {...escrow(c, 'getMilestone', 3, [0n], 'state'), orLater: ['5']}]}, // Approved, or already Released: finalizeMilestone is open to anyone
  {id: 'finalize-milestone', role: 'deployer', title: 'Chốt milestone 1, dự án hoàn thành', contract: 'MilestoneEscrow', fn: 'finalizeMilestone',
    build: c => call(c, 'MilestoneEscrow', at(c, 'escrow'), 'finalizeMilestone', [['milestoneId', 0n]]),
    before: c => [escrow(c, 'projectState', 1), escrow(c, 'getMilestone', 3, [0n], 'state')],
    after: c => [escrow(c, 'projectState', 3)],
    anyone: {reached: c => [escrow(c, 'projectState', 3)]}},
  {id: 'issue-credential', role: 'deployer', title: 'Mint CredentialNFT cho creator', contract: 'CredentialNFT', fn: 'issue',
    build: c => call(c, 'CredentialNFT', at(c, 'nft'), 'issue', [['projectId', projectIdOf(c)]]),
    before: c => [escrow(c, 'projectState', 3), read(c, 'CredentialNFT', 'nft', 'isIssued', false, [projectIdOf(c)])],
    learn: (c, receipt) => ({tokenId: String(eventFrom(c, 'CredentialNFT', at(c, 'nft'), 'CredentialIssued', receipt.logs).tokenId)}),
    after: c => [read(c, 'CredentialNFT', 'nft', 'tokenIdFor', need(c, 'tokenId'), [projectIdOf(c)]), ...fixed([read(c, 'CredentialNFT', 'nft', 'ownerOf', role(c, 'creator'), [BigInt(need(c, 'tokenId'))])]),
      read(c, 'CredentialNFT', 'nft', 'locked', true, [BigInt(need(c, 'tokenId'))])],
    anyone: {reached: c => [read(c, 'CredentialNFT', 'nft', 'isIssued', true, [projectIdOf(c)])],
      value: c => ({key: 'tokenId', read: read(c, 'CredentialNFT', 'nft', 'tokenIdFor', '', [projectIdOf(c)])})}},
  {id: 'withdraw-funds', role: 'creator', optional: true, title: 'Tuỳ chọn: creator rút tiền đã giải ngân', contract: 'MilestoneEscrow', fn: 'withdrawReleasedFunds',
    build: c => call(c, 'MilestoneEscrow', at(c, 'escrow'), 'withdrawReleasedFunds', []),
    before: c => [escrow(c, 'creatorWithdrawable', goal(c))],
    after: c => [escrow(c, 'creatorWithdrawable', 0), escrow(c, 'totalCreatorWithdrawn', goal(c))]},
  {id: 'claim-rewards', role: 'reviewer', optional: true, title: 'Tuỳ chọn: reviewer nhận thưởng', contract: 'ReviewCoordinator', fn: 'claimRewards',
    build: c => call(c, 'ReviewCoordinator', at(c, 'coordinator'), 'claimRewards', []),
    after: c => [read(c, 'ReviewCoordinator', 'coordinator', 'rewardCredit', 0, [role(c, 'reviewer')])]},
];
/** After this step the queue waits until the deployment is final and verified. */
export const VERIFY_AFTER = 'deploy-nft';
export const REQUIRED_STEPS = STEPS.filter(step => !step.optional).length;
/** eth_estimateGas on Sepolia or a Sepolia fork, 2026-12-23. Used only for the budget table; every signature re-estimates. */
export const ESTIMATED_GAS: Record<string, number> = {'deploy-core': 63_293_232, 'deploy-nft': 11_968_755, 'create-project': 15_328_631, 'approve-budget': 129_168, 'register-project': 804_719, 'faucet-contributor': 366_110,
  'approve-contribution': 129_168, contribute: 406_832, 'activate-project': 250_055, 'faucet-reviewer': 168_798, 'approve-stake': 129_168, stake: 398_094, 'submit-evidence': 604_260, 'propose-review': 1_913_117,
  'accept-review': 1_408_166, 'record-decision': 467_715, 'finalize-milestone': 271_933, 'issue-credential': 721_640, 'withdraw-funds': 184_622, 'claim-rewards': 92_491};

export function decodeRead(artifacts: Artifacts, e: Expectation, data: Hex): string {
  const result = decodeFunctionResult({abi: artifacts[e.contract].abi, functionName: e.fn, data}) as unknown;
  const value = e.field ? (result as Record<string, unknown>)[e.field] : result;
  if (value === undefined || value !== null && typeof value === 'object') throw Error(`${e.label}: kết quả không đọc được`);
  return String(value);
}
export const meets = (e: Expectation, actual: string) => e.min ? BigInt(actual) >= BigInt(e.expected) : [e.expected, ...e.orLater ?? []].some(x => actual.toLowerCase() === x.toLowerCase());

// ---- gas and fees -------------------------------------------------------------------------------------------
export const GAS_FACTORS = [[13n, 10n], [15n, 10n]] as const;
export const scaleGas = (estimate: bigint, [n, d]: readonly [bigint, bigint]) => (estimate * n + d - 1n) / d;
export function fees(baseFee: bigint, tips: bigint[], limits: ChainConfig['limits']) {
  const tip = [...tips, BigInt(limits.minTipWei)].reduce((a, b) => a > b ? a : b);
  const maxFeePerGas = 2n * baseFee + tip;
  if (maxFeePerGas > BigInt(limits.maxFeePerGasWei)) throw Error(`Phí ${maxFeePerGas} wei/gas vượt trần ${limits.maxFeePerGasWei}`);
  return {maxPriorityFeePerGas: tip, maxFeePerGas};
}

// ---- transactions -------------------------------------------------------------------------------------------
export type WalletTransaction = {type: '0x2'; chainId: Hex; from: Address; to?: Address; nonce: Hex; gas: Hex; maxFeePerGas: Hex; maxPriorityFeePerGas: Hex; value: '0x0'; data: Hex};
export const hex = (n: bigint | number) => `0x${n.toString(16)}` as Hex;
/** What the Owner reviews: target and calldata. Gas and fees are refreshed on every check and are not part of it. */
export const contentDigest = (from: string, to: string | null | undefined, data: Hex) => keccak256(toBytes(`${from.toLowerCase()}|${(to ?? 'create').toLowerCase()}|${keccak256(data)}`));
export type ChainTransaction = {hash?: string; from?: string; to?: string | null; nonce?: string; gas?: string; value?: string; input?: string; chainId?: string; blockNumber?: string | null};
/** A provider that leaves out a field we compare has told us nothing about it. */
export const isComplete = (t: ChainTransaction | null): t is ChainTransaction => !!t && [t.from, t.input, t.value, t.nonce].every(v => typeof v === 'string') && t.to !== undefined;
export function sameTransaction(sent: WalletTransaction, mined: ChainTransaction): string | null {
  if (mined.from?.toLowerCase() !== sent.from.toLowerCase()) return 'ví gửi khác';
  if ((mined.to ?? '').toLowerCase() !== (sent.to ?? '').toLowerCase()) return 'địa chỉ nhận khác';
  if (mined.input?.toLowerCase() !== sent.data.toLowerCase()) return 'dữ liệu gọi khác';
  if (BigInt(mined.value ?? -1) !== 0n) return 'có kèm ETH';
  if (mined.chainId !== undefined && BigInt(mined.chainId) !== BigInt(sent.chainId)) return 'chain khác';
  if (mined.nonce !== undefined && BigInt(mined.nonce) !== BigInt(sent.nonce)) return 'nonce khác';
  return null;
}
export const eth = (wei: bigint) => formatEther(wei);

// ---- mode, wallet and HTTP boundary -------------------------------------------------------------------------
export const FORK_WALLET = 'local.trustlaunch.fork-wallet', METAMASK = 'io.metamask';
/** Fork is the default. LIVE needs the exact variable and no --fork; anything ambiguous is refused. */
export function resolveMode(env: Record<string, string | undefined>, fork: boolean): Mode {
  const live = env.V2_DEPLOY_LIVE;
  if (live !== undefined && live !== '' && live !== '1') throw Error('V2_DEPLOY_LIVE chỉ nhận giá trị 1');
  if (live === '1' && fork) throw Error('Không dùng --fork cùng V2_DEPLOY_LIVE=1');
  return live === '1' ? 'LIVE' : 'FORK';
}
export type Provider = {request: (a: {method: string; params?: unknown[]}) => Promise<unknown>};
/** A fork has the same chain id as the real network, so the two modes accept disjoint wallets:
 * MetaMask can never sign in fork mode, and the rehearsal wallet can never be used in live mode. */
export function acceptsWallet(mode: Mode, detail: unknown): detail is {info: {rdns: string}; provider: Provider} {
  const d = detail as {info?: {rdns?: unknown}; provider?: {isMetaMask?: unknown; request?: unknown}} | undefined;
  if (typeof d?.provider?.request !== 'function') return false;
  return mode === 'LIVE' ? d.info?.rdns === METAMASK && d.provider.isMetaMask === true : d.info?.rdns === FORK_WALLET && d.provider.isMetaMask !== true;
}
export const isLoopback = (url: string) => {const u = new URL(url); return u.protocol === 'http:' && u.hostname === '127.0.0.1';};
export const GET_ROUTES = ['/', '/client.js'], POST_ROUTES = ['/api/state', '/api/check', '/api/arm', '/api/sent', '/api/rejected', '/api/unknown'];
export function boundary(mode: Mode, port: number, r: {method?: string; host?: string; origin?: string; path?: string; contentType?: string; site?: string}, routes = {get: GET_ROUTES, post: POST_ROUTES}) {
  const host = `127.0.0.1:${port}`, origin = `http://${host}`;
  const get = mode === 'FORK' ? [...routes.get, '/fork-wallet.js'] : routes.get, post = mode === 'FORK' ? [...routes.post, '/api/fork-wallet'] : routes.post;
  if (r.host !== host || r.origin !== undefined && r.origin !== origin || r.site === 'cross-site') throw Error('Chỉ nhận yêu cầu từ trang trên 127.0.0.1');
  if (r.method === 'GET' ? !get.includes(r.path ?? '') : r.method !== 'POST' || !post.includes(r.path ?? '') || r.origin !== origin || !/^application\/json(?:;.*)?$/.test(r.contentType ?? ''))
    throw Error('Đường dẫn hoặc phương thức không được phép');
}
