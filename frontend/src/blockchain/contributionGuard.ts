import {BaseError, ContractFunctionRevertedError, ContractFunctionZeroDataError, getAddress, zeroAddress, type Address, type PublicClient} from 'viem';
import {coordinatorAbi} from './coordinatorAbi';
import {milestoneEscrowAbi} from './abi';
import {REMEDIATED_STACK, type OnchainConfig} from './config';
import {releaseInfo, reviewerTrust, SUPERSEDED_CONTRIBUTE_TEXT, UNTRUSTED_REVIEWER_TEXT} from './releases';
import type {OnchainSnapshot} from './types';

// Known issue G2-H1 (docs/KNOWN_LIMITATIONS.md): a Phase 3 escrow accepts contributions before
// its Coordinator enrollment. Once fully funded but not enrolled it can neither activate nor
// refund. The deployed contracts cannot change, so the UI refuses to start a contribution
// unless the chain proves the escrow is enrolled with terms the Coordinator accepts.
// Every read that cannot be completed blocks (fail-closed).

export type ContributionGuard =
  | {status: 'checking'}
  | {status: 'allowed'; enrollmentRequired: boolean}
  | {status: 'blocked'; reason: 'not-enrolled'}
  | {status: 'blocked'; reason: 'terms-mismatch'; reviewPeriod: bigint; retryPeriod: bigint; policyReviewPeriod: bigint; policyRetryPeriod: bigint}
  | {status: 'blocked'; reason: 'superseded'}
  | {status: 'blocked'; reason: 'untrusted-reviewer'}
  | {status: 'blocked'; reason: 'read-failed'};

type Reader = Pick<PublicClient, 'readContract'>;

/** True only for an EVM revert or empty return: the escrow predates the enrollment getter. */
export function isMissingGetter(cause: unknown) {
  if (!(cause instanceof BaseError)) return false;
  const found = cause.walk(error => error instanceof ContractFunctionRevertedError || error instanceof ContractFunctionZeroDataError);
  return found instanceof ContractFunctionRevertedError || found instanceof ContractFunctionZeroDataError;
}

type GuardedTerms = 'reviewer' | 'reviewPeriod' | 'retryPeriod' | 'blockNumber' | 'enrollmentRegistry';

/**
 * Reads, at the snapshot block, whether contributing to this escrow is safe from G2-H1.
 * `knownCoordinator` is the canonical Coordinator; an escrow reviewed by it always requires enrollment,
 * even if the escrow getter read fails.
 */
export async function readContributionGuard(client: Reader, escrow: Address, snapshot: Pick<OnchainSnapshot, GuardedTerms>, knownCoordinator?: Address): Promise<ContributionGuard> {
  const blockNumber = snapshot.blockNumber;
  let enrollmentRequired = Boolean(knownCoordinator && getAddress(snapshot.reviewer) === getAddress(knownCoordinator));
  try {
    // The snapshot already read this getter at the same block; undefined means that read did not succeed.
    const bound = snapshot.enrollmentRegistry !== undefined ? snapshot.enrollmentRegistry
      : await client.readContract({address: escrow, abi: milestoneEscrowAbi, functionName: 'enrollmentRegistry', blockNumber} as never) as Address;
    if (bound !== null && getAddress(bound) !== zeroAddress) enrollmentRequired = true;
  } catch (cause) {
    // Older escrow bytecode has no enrollment check, so activation never waits for one.
    if (!isMissingGetter(cause)) return {status: 'blocked', reason: 'read-failed'};
  }
  if (!enrollmentRequired) return {status: 'allowed', enrollmentRequired: false};

  let enrolled: boolean, policyReviewPeriod: bigint, policyRetryPeriod: bigint;
  try {
    [enrolled, policyReviewPeriod, policyRetryPeriod] = await Promise.all([
      client.readContract({address: snapshot.reviewer, abi: coordinatorAbi, functionName: 'isEnrolledEscrow', args: [escrow], blockNumber} as never) as Promise<boolean>,
      client.readContract({address: snapshot.reviewer, abi: coordinatorAbi, functionName: 'REVIEW_PERIOD', blockNumber} as never) as Promise<bigint>,
      client.readContract({address: snapshot.reviewer, abi: coordinatorAbi, functionName: 'RETRY_PERIOD', blockNumber} as never) as Promise<bigint>,
    ]);
  } catch {
    return {status: 'blocked', reason: 'read-failed'};
  }
  if (typeof enrolled !== 'boolean' || typeof policyReviewPeriod !== 'bigint' || typeof policyRetryPeriod !== 'bigint') return {status: 'blocked', reason: 'read-failed'};
  if (snapshot.reviewPeriod !== policyReviewPeriod || snapshot.retryPeriod !== policyRetryPeriod)
    return {status: 'blocked', reason: 'terms-mismatch', reviewPeriod: snapshot.reviewPeriod, retryPeriod: snapshot.retryPeriod, policyReviewPeriod, policyRetryPeriod};
  if (!enrolled) return {status: 'blocked', reason: 'not-enrolled'};
  return {status: 'allowed', enrollmentRequired: true};
}

/**
 * Everything the web requires before money goes into an escrow, by release:
 * superseded deployments take no new money, v2 only projects reviewed by TrustLaunch's Coordinator (F8),
 * then the enrollment check above. Used by both the UI and the transaction layer.
 */
export async function readReleaseContributionGuard(client: Reader, config: Pick<OnchainConfig, 'chainId' | 'escrowAddress' | 'registryAddress'>, snapshot: Pick<OnchainSnapshot, GuardedTerms>): Promise<ContributionGuard> {
  const release = releaseInfo(config);
  if (release.superseded) return {status: 'blocked', reason: 'superseded'};
  if (release.release === 'v2') {
    const trust = reviewerTrust(snapshot, release);
    if (trust === 'untrusted') return {status: 'blocked', reason: 'untrusted-reviewer'};
    if (trust === 'unknown') return {status: 'blocked', reason: 'read-failed'};
  }
  return readContributionGuard(client, config.escrowAddress, snapshot, release.coordinator ?? REMEDIATED_STACK.coordinator);
}

const hours = (seconds: bigint) => `${Number(seconds) / 3600} giờ`;

/** Plain-text reason, used where a <Term> cannot render (transaction errors). */
export function contributionGuardMessage(guard: ContributionGuard): string | undefined {
  if (guard.status === 'checking') return 'Đang kiểm tra dự án đã đăng ký với Coordinator chưa. Chưa thể góp vốn.';
  if (guard.status === 'allowed') return undefined;
  if (guard.reason === 'superseded') return `Chưa thể góp vốn: ${SUPERSEDED_CONTRIBUTE_TEXT}`;
  if (guard.reason === 'untrusted-reviewer') return `Chưa thể góp vốn: ${UNTRUSTED_REVIEWER_TEXT} TrustLaunch chỉ mở góp vốn cho dự án dùng Coordinator của mình.`;
  if (guard.reason === 'not-enrolled') return 'Chưa thể góp vốn: dự án chưa đăng ký với Coordinator. Nếu góp đủ vốn trước khi đăng ký, tiền sẽ bị giữ trong escrow và không hoàn lại được cho tới khi Creator đăng ký.';
  if (guard.reason === 'terms-mismatch') return `Chưa thể góp vốn: thời hạn review / retry của dự án (${hours(guard.reviewPeriod)} / ${hours(guard.retryPeriod)}) khác quy định của Coordinator (${hours(guard.policyReviewPeriod)} / ${hours(guard.policyRetryPeriod)}). Dự án này không đăng ký được, nên tiền góp đủ sẽ bị khóa.`;
  return 'Chưa thể góp vốn: chưa đọc được trạng thái đăng ký từ Sepolia. Hãy đọc lại từ chain.';
}

type CreateReader = Pick<PublicClient, 'readContract' | 'getCode'>;

/**
 * Mirrors the MilestoneEscrow constructor: a reviewer contract whose `registry()` is the creating
 * Registry binds the new escrow to Coordinator enrollment. Such a project must use the Coordinator's
 * review/retry policy, or `registerProject` reverts and funds sent to it can lock (G2-H1, case B).
 * Returns a plain-language reason to block creation, or undefined when creation is safe.
 * Every read that cannot be completed blocks (fail-closed).
 */
export async function readCreateTermsBlock(client: CreateReader, input: {registry: Address; reviewer: Address; reviewPeriod: bigint; retryPeriod: bigint; blockNumber?: bigint}): Promise<string | undefined> {
  const failed = 'Chưa thể tạo dự án: chưa đọc được reviewer từ Sepolia nên không xác nhận được điều khoản đăng ký với Coordinator. Hãy thử lại.';
  const {registry, reviewer, reviewPeriod, retryPeriod, blockNumber} = input;
  let code: string | undefined;
  try {
    code = await client.getCode({address: reviewer, ...(blockNumber === undefined ? {} : {blockNumber})});
  } catch {
    return failed;
  }
  if (!code || code === '0x') return undefined;
  let bound: Address;
  try {
    bound = await client.readContract({address: reviewer, abi: coordinatorAbi, functionName: 'registry', blockNumber} as never) as Address;
  } catch (cause) {
    // A contract without the registry getter is a legacy reviewer: the escrow never requires enrollment.
    return isMissingGetter(cause) ? undefined : failed;
  }
  if (typeof bound !== 'string') return failed;
  if (getAddress(bound) !== getAddress(registry)) return undefined;
  let policy: [bigint, bigint];
  try {
    policy = await Promise.all([
      client.readContract({address: reviewer, abi: coordinatorAbi, functionName: 'REVIEW_PERIOD', blockNumber} as never) as Promise<bigint>,
      client.readContract({address: reviewer, abi: coordinatorAbi, functionName: 'RETRY_PERIOD', blockNumber} as never) as Promise<bigint>,
    ]);
  } catch {
    return failed;
  }
  if (policy.some(value => typeof value !== 'bigint')) return failed;
  if (reviewPeriod !== policy[0] || retryPeriod !== policy[1])
    return `Chưa thể tạo dự án: reviewer là Coordinator, nên thời gian đánh giá / nộp lại phải đúng quy định (${hours(policy[0])} / ${hours(policy[1])}); bạn đang nhập ${hours(reviewPeriod)} / ${hours(retryPeriod)}. Dự án như vậy không đăng ký được và tiền góp đủ sẽ bị khóa. Hãy dùng reviewer mặc định hoặc sửa thời hạn.`;
  return undefined;
}
