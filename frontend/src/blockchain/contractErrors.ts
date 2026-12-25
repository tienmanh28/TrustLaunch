import {decodeErrorResult, type Hex} from 'viem';
import {milestoneEscrowAbi} from './abi';
import {projectRegistryAbi} from './registry';
import {scheduleIssueMessage, type ScheduleIssue} from './v2Rules';
import {messages} from '../i18n';

const t = () => messages('core').contractErrors;

// Vietnamese messages for custom errors of MilestoneEscrow and ProjectRegistry. An error that is not
// listed keeps the library's own text, so nothing is hidden behind a guess.

export interface ContractErrorInfo {name: string; args: readonly unknown[]}

const projectStates = () => [t().projectFunding, t().inProgress, t().projectRefundable, t().projectCompleted];
const milestoneStates = () => [t().milestoneNotStarted, t().inProgress, t().milestoneSubmitted, t().milestoneApproved, t().milestoneRejected, t().milestonePaid, t().milestoneFailed];
const stateName = (names: string[], value: unknown) => names[Number(value)] ?? t().unknownState(String(value));

const FIXED: Record<string, string> = {
  get ZeroAddress() {return t().zeroAddress;},
  get InvalidRoleConfiguration() {return t().sameRoles;},
  get InvalidCoordinatorBinding() {return t().coordinatorBinding;},
  get EnrollmentRequired() {return t().enrollmentRequired;},
  get UnsupportedCoordinatorTerms() {return t().coordinatorTerms;},
  get ActivationWindowClosed() {return t().activationClosed;},
  get ActivationWindowOpen() {return t().activationOpen;},
  get InvalidFundingConfiguration() {return t().fundingConfiguration;},
  get FundingClosed() {return t().fundingClosed;},
  get FundingGoalNotReached() {return t().goalNotReached;},
  get FundingGoalExceeded() {return t().goalExceeded;},
  get ZeroAmountReceived() {return t().zeroAmount;},
  get Unauthorized() {return t().unauthorized;},
  get DeadlineNotReached() {return t().tooEarly;},
  get DeadlinePassed() {return t().tooLate;},
  get InvalidEvidence() {return t().evidenceInvalid;},
  get RetryUnavailable() {return t().noRetry;},
  get NothingToWithdraw() {return t().nothingToWithdraw;},
  get NothingToRefund() {return t().nothingToRefund;},
  get RefundAlreadyClaimed() {return t().refundClaimed;},
  get ReentrantCall() {return t().reentrant;},
  get TokenCallFailed() {return t().tokenCall;},
  get TokenBalanceQueryFailed() {return t().balanceQuery;},
  get InvalidSlug() {return t().slugInvalid;},
  get InvalidMetadata() {return t().metadataInvalid;},
  get DuplicateProject() {return t().duplicateProject;},
  get InvalidProjectIndex() {return t().indexInvalid;},
  get InvalidFundingToken() {return t().tokenInvalid;},
  get UnknownProject() {return t().projectUnknown;},
};

/** Finds a decoded or raw custom error anywhere in a (viem) error cause chain. */
export function findContractError(error: unknown): ContractErrorInfo | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 12 && current && typeof current === 'object'; depth++) {
    const item = current as {data?: unknown; raw?: unknown; cause?: unknown};
    const decoded = item.data && typeof item.data === 'object' ? item.data as {errorName?: unknown; args?: unknown} : undefined;
    if (typeof decoded?.errorName === 'string') return {name: decoded.errorName, args: Array.isArray(decoded.args) ? decoded.args : []};
    for (const hex of [item.raw, item.data]) {
      if (typeof hex !== 'string' || !/^0x[0-9a-fA-F]{8}/.test(hex)) continue;
      for (const abi of [milestoneEscrowAbi, projectRegistryAbi]) {
        try {
          const result = decodeErrorResult({abi, data: hex as Hex});
          return {name: result.errorName, args: (result.args ?? []) as readonly unknown[]};
        } catch { /* Not an error of this contract. */ }
      }
    }
    current = item.cause;
  }
  return undefined;
}

/** The constructor's schedule errors carry the same values the form computes, so both share one message. */
export function scheduleIssueFromError(error: unknown): ScheduleIssue | undefined {
  const found = findContractError(error);
  if (!found || !found.args.every(value => typeof value === 'bigint')) return undefined;
  const [a, b, c] = found.args as bigint[];
  switch (found.name) {
    case 'DeadlineSpacingTooShort': return c === undefined ? undefined : {kind: 'deadline-spacing', index: Number(a), required: b, actual: c};
    case 'FundingDurationTooLong': return b === undefined ? undefined : {kind: 'funding-too-long', latest: a, actual: b};
    case 'ProjectDurationTooLong': return b === undefined ? undefined : {kind: 'project-too-long', latest: a, actual: b};
    case 'ReviewPeriodTooLong': return b === undefined ? undefined : {kind: 'review-period-too-long', maximum: a, actual: b};
    case 'RetryPeriodTooLong': return b === undefined ? undefined : {kind: 'retry-period-too-long', maximum: a, actual: b};
    default: return undefined;
  }
}

/** `contribute` and `activateProject` ask the reviewer contract about enrollment; a contract that cannot answer reverts without data. */
function isEmptyEnrollmentRevert(error: unknown): boolean {
  let current: unknown = error, guarded = false, empty = false;
  for (let depth = 0; depth < 12 && current && typeof current === 'object'; depth++) {
    const item = current as {name?: unknown; functionName?: unknown; data?: unknown; raw?: unknown; signature?: unknown; reason?: unknown; cause?: unknown};
    if (item.functionName === 'contribute' || item.functionName === 'activateProject') guarded = true;
    if (item.name === 'ContractFunctionRevertedError')
      empty = !item.data && !item.signature && (!item.raw || item.raw === '0x') && (!item.reason || item.reason === 'execution reverted');
    current = item.cause;
  }
  return guarded && empty;
}

/** Plain Vietnamese reason, or undefined when the error is not one of ours. */
export function contractErrorMessage(error: unknown): string | undefined {
  const schedule = scheduleIssueFromError(error);
  if (schedule) return scheduleIssueMessage(schedule);
  const found = findContractError(error);
  if (!found) return isEmptyEnrollmentRevert(error)
    ? t().emptyRevert
    : undefined;
  const [first, second] = found.args;
  switch (found.name) {
    case 'InvalidMilestoneConfiguration': return t().milestoneConfiguration(Number(first) + 1);
    case 'InvalidMilestoneId': return t().milestoneId(Number(first) + 1);
    case 'InvalidProjectState': return t().projectState(stateName(projectStates(), second), stateName(projectStates(), first));
    case 'InvalidMilestoneState': return t().milestoneState(Number(first) + 1, stateName(milestoneStates(), second));
    default: return Object.hasOwn(FIXED, found.name) ? FIXED[found.name] : undefined;
  }
}
