/** The 20 transactions of the signing session, written down by hand from docs/V2_SPEC.vi.md and the demo files: the function text, the target, the
 * arguments and the order. It deliberately uses nothing from v2Deploy.ts, v2Queue.ts or the ABI artifacts, so an error there cannot also be here.
 * Hashes and CIDs were computed with cast and Python hashlib. The unit tests and the rehearsal compare what the wallet receives with this table. */
import {encodeAbiParameters, encodeFunctionData, keccak256, parseAbi, type Address, type Hex} from 'viem';

export const WALLETS = {deployer: '0x778e766f6A761914e1B5363108F4F2a3F732F008', creator: '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce', reviewer: '0x87Dd4D01056B295dEAe4396d8A7603175361A270'} as const;
export type Signer = keyof typeof WALLETS;
export const USDC = '0xB6e887c91aEE5bF543545ccdF2Df717844ECd609', CHAIN = '0xaa36a7';
/** Signer of step 1, 2, … 20. */
export const SIGNERS: Signer[] = ['deployer', 'deployer', 'creator', 'creator', 'creator', 'deployer', 'deployer', 'deployer', 'deployer', 'reviewer', 'reviewer', 'reviewer', 'creator', 'creator', 'reviewer', 'reviewer', 'deployer', 'deployer', 'creator', 'reviewer'];
/** Nonce of step 1, 2, … 20 if no step reverts and nobody else makes one of the open calls. */
export const NONCES = [16, 17, 89, 90, 91, 18, 19, 20, 21, 36, 37, 38, 92, 93, 39, 40, 22, 23, 94, 41];
/** What the chain gives during the session. `now` is the time of the block at which step 3 is prepared; `raised` is what strangers already contributed. */
export type Live = {registry: Address; coordinator: Address; staking: Address; nft: Address; escrow: Address; projectId: Hex; now: number; raised: bigint};
/** Addresses that follow from the wallets' nonces 16 / 89 / 36, if nobody else creates a project before step 3. */
export const LIVE: Omit<Live, 'now'> = {registry: '0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619', coordinator: '0xb799944E3110574BB2D6A00dCE78B49ada914008', staking: '0x1c7691F52e918240c6c60cF42848fa2E2D9ad746', nft: '0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF',
  escrow: '0x74bCfA26BCC989bb72f185A16452f2cCBd9968f6', projectId: '0x9db2e7f89aab7a2f43534c1b2685fc4ac3888231c2ce987cfd8d3c1c27326a96', raised: 0n};

const abi = parseAbi([
  'struct Milestone {uint256 allocation; uint64 submissionDeadline; bytes32 criteriaHash;}',
  'struct Project {string slug; bytes32 metadataHash; string metadataURI; address reviewer; uint256 fundingGoal; uint64 fundingDeadline; uint64 reviewPeriod; uint64 retryPeriod; Milestone[] milestones;}',
  'function createProject(Project input)', 'function approve(address spender, uint256 amount)', 'function registerProject(bytes32 projectId)', 'function faucet()', 'function contribute(uint256 amount)', 'function activateProject()',
  'function stake(uint256 amount)', 'function submitEvidence(uint256 milestoneId, bytes32 evidenceHash, string evidenceURI)', 'function proposeReview(bytes32 projectId, uint256 milestoneId, address reviewer)', 'function acceptReview(bytes32 proposalId)',
  'function recordDecision(bytes32 reviewId, bool approved, bytes32 rationaleHash)', 'function finalizeMilestone(uint256 milestoneId)', 'function issue(bytes32 projectId)', 'function withdrawReleasedFunds()', 'function claimRewards()',
]);
/** First review of milestone 0, first proposal: ReviewCoordinator.reviewIdFor and proposeReview. */
export function reviewIds(l: Live): {reviewId: Hex; proposalId: Hex} {
  const reviewId = keccak256(encodeAbiParameters([{type: 'uint256'}, {type: 'address'}, {type: 'address'}, {type: 'bytes32'}, {type: 'address'}, {type: 'uint256'}, {type: 'uint8'}], [11155111n, l.coordinator, l.registry, l.projectId, l.escrow, 0n, 1]));
  return {reviewId, proposalId: keccak256(encodeAbiParameters([{type: 'uint256'}, {type: 'address'}, {type: 'bytes32'}, {type: 'uint256'}], [11155111n, l.coordinator, reviewId, 1n]))};
}
type Expected = {to: Address; data: Hex} | {initcode: Hex; bytes: number; argument: Address};
export function expected(n: number, l: Live): Expected {
  const mUSDC = 1_000_000n, funding = BigInt(Math.floor(l.now / 3600) * 3600 + 259_200);
  switch (n) {
    case 1: return {initcode: '0xddf9068412411349b1b9dd8b2a10fdd6c90ab8ccca9f67bcdbefb4e4010adad8', bytes: 43_634, argument: USDC};
    case 2: return {initcode: '0x7236b629e881c0da847a2898b5d0a228244e51e31b25907b7c5dd204ee36f62d', bytes: 8_217, argument: l.coordinator};
    case 3: return {to: l.registry, data: encodeFunctionData({abi, functionName: 'createProject', args: [{slug: 'trustlaunch-v2-demo', metadataHash: '0x9482f9f70cc29e1575d9c4642048e63e75e6cfd241ae28579b594f37a77911e8',
      metadataURI: 'ipfs://bafkreiaq7d4wyaz2xfxisujqxvjysr5xiefy6wr2zncfhcwwogp4j75wqq', reviewer: l.coordinator, fundingGoal: 10n * mUSDC, fundingDeadline: funding, reviewPeriod: 172_800n, retryPeriod: 172_800n,
      milestones: [{allocation: 10n * mUSDC, submissionDeadline: funding + 691_200n, criteriaHash: '0x9ae920d80b2a57ab338bd8f27d6e2ecf391f747109bd0496dd95494604f5e566'}]}]})};
    case 4: return {to: USDC, data: encodeFunctionData({abi, functionName: 'approve', args: [l.coordinator, 20n * mUSDC]})};
    case 5: return {to: l.coordinator, data: encodeFunctionData({abi, functionName: 'registerProject', args: [l.projectId]})};
    case 6: case 10: return {to: USDC, data: encodeFunctionData({abi, functionName: 'faucet'})};
    case 7: return {to: USDC, data: encodeFunctionData({abi, functionName: 'approve', args: [l.escrow, 10n * mUSDC]})};
    case 8: return {to: l.escrow, data: encodeFunctionData({abi, functionName: 'contribute', args: [10n * mUSDC - l.raised]})};
    case 9: return {to: l.escrow, data: encodeFunctionData({abi, functionName: 'activateProject'})};
    case 11: return {to: USDC, data: encodeFunctionData({abi, functionName: 'approve', args: [l.staking, 100n * mUSDC]})};
    case 12: return {to: l.staking, data: encodeFunctionData({abi, functionName: 'stake', args: [100n * mUSDC]})};
    case 13: return {to: l.escrow, data: encodeFunctionData({abi, functionName: 'submitEvidence', args: [0n, '0xc20d07e38298676eeaac30c1c9093e81f46818008b7dc25c3828f5ec950d6c28', 'ipfs://bafkreidxdacr4oh4ys5nj6m7mb4ab3jhlj47ad65erfdf6opurtdktlqci']})};
    case 14: return {to: l.coordinator, data: encodeFunctionData({abi, functionName: 'proposeReview', args: [l.projectId, 0n, WALLETS.reviewer]})};
    case 15: return {to: l.coordinator, data: encodeFunctionData({abi, functionName: 'acceptReview', args: [reviewIds(l).proposalId]})};
    case 16: return {to: l.coordinator, data: encodeFunctionData({abi, functionName: 'recordDecision', args: [reviewIds(l).reviewId, true, '0x94c76d02b7752ac7da205967605c77d48134060604bdd000634d559acc82bfd8']})};
    case 17: return {to: l.escrow, data: encodeFunctionData({abi, functionName: 'finalizeMilestone', args: [0n]})};
    case 18: return {to: l.nft, data: encodeFunctionData({abi, functionName: 'issue', args: [l.projectId]})};
    case 19: return {to: l.escrow, data: encodeFunctionData({abi, functionName: 'withdrawReleasedFunds'})};
    case 20: return {to: l.coordinator, data: encodeFunctionData({abi, functionName: 'claimRewards'})};
  }
  throw Error(`Không có bước ${n}`);
}
/** Gas and fees that the caller knows from elsewhere, or their allowed range. */
export type Money = {gas: [bigint, bigint]; maxFeePerGas: [bigint, bigint]; maxPriorityFeePerGas: [bigint, bigint]};
/** Every way in which `tx`, as the wallet received it, differs from step `n`. Fields nobody planned count as differences too. */
export function differences(n: number, tx: Record<string, unknown>, l: Live, nonce: number, money: Money): string[] {
  const e = expected(n, l), wrong: string[] = [], check = (field: string, want: unknown) => {if (tx[field] !== want) wrong.push(`${field}: ví nhận ${String(tx[field]).slice(0, 90)}, bảng ghi ${String(want).slice(0, 90)}`);};
  const fields = ['type', 'chainId', 'from', 'nonce', 'gas', 'maxFeePerGas', 'maxPriorityFeePerGas', 'value', 'data', ...('to' in e ? ['to'] : [])].sort().join(), got = Object.keys(tx).sort().join();
  if (fields !== got) wrong.push(`các trường: ví nhận ${got}, bảng ghi ${fields}`);
  check('type', '0x2'); check('chainId', CHAIN); check('from', WALLETS[SIGNERS[n - 1]]); check('value', '0x0'); check('nonce', `0x${nonce.toString(16)}`);
  if ('to' in e) {check('to', e.to); check('data', e.data);} else {
    const data = String(tx.data), code = data.slice(0, 2 + 2 * e.bytes) as Hex;
    if (keccak256(code) !== e.initcode || data.slice(code.length) !== e.argument.slice(2).toLowerCase().padStart(64, '0')) wrong.push(`data: initcode hoặc tham số constructor khác bảng (${(data.length - 2) / 2} byte)`);
  }
  for (const [field, [low, high]] of Object.entries(money)) {
    const text = tx[field]; if (typeof text !== 'string' || !/^0x[1-9a-f][0-9a-f]*$/.test(text) || BigInt(text) < low || BigInt(text) > high) wrong.push(`${field}: ví nhận ${text}, bảng cho phép ${low} tới ${high}`);
  }
  return wrong;
}
