import {decodeEventLog, type Abi, type Address, type Hash, type TransactionReceipt} from 'viem';
import {milestoneEscrowAbi, mockUSDCAbi} from './abi';
import type {ReviewerConfig} from './config';
import {coordinatorAbi} from './coordinatorAbi';
import type {ContractAction} from './gateway';
import {projectRegistryAbi} from './registry';
import {sameAddress} from './reviewModel';
import {reviewerStakingAbi} from './reviewerAbi';
import type {ReviewerAction} from './reviewerModel';

/**
 * Proof that an action happened: the event that the TrustLaunch contract emits for it.
 *
 * The mined transaction's `to`, `data` and `status` are not proof. A wallet may wrap the call: MetaMask's "Added
 * protection" sends it through DelegationManager.redeemDelegations, whose transaction can succeed although the inner
 * call failed. Every action below emits its event on every successful path of the contract, so a successful receipt
 * without that event means the action was not carried out.
 */
export type OutcomeCheck = (receipt: Pick<TransactionReceipt, 'logs'>) => boolean;
type Args = Record<string, unknown>;

function emitted(address: Address, abi: Abi | readonly unknown[], eventName: string, matches: (args: Args) => boolean = () => true): OutcomeCheck {
  return ({logs}) => logs.some(log => {
    if (log.removed || !sameAddress(log.address, address)) return false;
    try {
      const event = decodeEventLog({abi: abi as Abi, data: log.data, topics: log.topics});
      return event.eventName === eventName && matches((event.args ?? {}) as Args);
    } catch {return false;}
  });
}
const any = (...checks: OutcomeCheck[]): OutcomeCheck => receipt => checks.some(check => check(receipt));
const by = (name: string, account: Address) => (args: Args) => sameAddress(args[name] as string, account);
const sameHash = (a: unknown, b: Hash) => typeof a === 'string' && a.toLowerCase() === b.toLowerCase();

/** The wallet may let its owner lower the allowance, so any new non-zero allowance counts; revoking must reach zero. */
const approved = (token: Address, owner: Address, spender: Address, amount: bigint) => emitted(token, mockUSDCAbi, 'Approval',
  args => sameAddress(args.owner as string, owner) && sameAddress(args.spender as string, spender) && (amount === 0n ? args.amount === 0n : (args.amount as bigint) > 0n));

export function escrowActionOutcome(config: {mockUSDCAddress: Address; escrowAddress: Address}, account: Address, action: ContractAction): OutcomeCheck {
  const escrow = (eventName: string, matches?: (args: Args) => boolean) => emitted(config.escrowAddress, milestoneEscrowAbi, eventName, matches);
  switch (action.kind) {
    case 'faucet': return emitted(config.mockUSDCAddress, mockUSDCAbi, 'FaucetClaimed', by('account', account));
    case 'approve': return approved(config.mockUSDCAddress, account, config.escrowAddress, action.amount);
    case 'contribute': return escrow('ContributionReceived', args => by('contributor', account)(args) && args.requestedAmount === action.amount);
    case 'activate': return escrow('ProjectActivated');
    case 'triggerFundingRefund': return escrow('ProjectMadeRefundable');
    case 'submitEvidence': return escrow('EvidenceSubmitted', args => args.milestoneId === action.milestoneId
      && sameHash(args.evidenceHash, action.evidenceHash) && args.evidenceURI === action.evidenceURI);
    case 'approveMilestone': return escrow('MilestoneDecisionRecorded', args => args.milestoneId === action.milestoneId && args.approved === true);
    case 'rejectMilestone': return escrow('MilestoneDecisionRecorded', args => args.milestoneId === action.milestoneId && args.approved === false);
    // A missed deadline either ends the project or counts as a rejected attempt.
    case 'processTimeout': return any(escrow('ProjectMadeRefundable'),
      escrow('MilestoneDecisionRecorded', args => args.milestoneId === action.milestoneId && args.approved === false));
    case 'finalize': return escrow('MilestoneFinalized', args => args.milestoneId === action.milestoneId);
    case 'withdraw': return escrow('CreatorWithdrawal', by('creator', account));
    case 'claimRefund': return escrow('RefundClaimed', by('contributor', account));
  }
}

export function reviewerActionOutcome(config: ReviewerConfig, account: Address, action: ReviewerAction): OutcomeCheck {
  const staking = (eventName: string, matches: (args: Args) => boolean) => emitted(config.stakingAddress, reviewerStakingAbi, eventName, matches);
  const coordinator = (eventName: string, matches: (args: Args) => boolean) => emitted(config.coordinatorAddress, coordinatorAbi, eventName, matches);
  switch (action.kind) {
    case 'approve': return approved(config.mockUSDCAddress, account, config.stakingAddress, action.amount);
    case 'stake': return staking('ReviewerStaked', args => by('reviewer', account)(args) && args.amount === action.amount);
    case 'requestWithdraw': return staking('WithdrawalRequested', args => by('reviewer', account)(args) && args.amount === action.amount);
    case 'cancelWithdraw': return staking('WithdrawalCancelled', by('reviewer', account));
    case 'withdraw': return staking('StakeWithdrawn', by('reviewer', account));
    case 'claimSlashCredit': return staking('SlashCreditClaimed', by('beneficiary', account));
    case 'approveReviewBudget': return approved(config.mockUSDCAddress, account, config.coordinatorAddress, action.amount);
    case 'registerProject': return coordinator('ProjectRegistered', args => sameHash(args.projectId, action.projectId));
    case 'proposeReview': return coordinator('ReviewProposed', args => sameHash(args.projectId, action.projectId)
      && args.milestoneId === action.milestoneId && by('proposedReviewer', action.reviewer)(args));
    case 'cancelProposal': case 'expireProposal': return coordinator('ProposalClosed', args => sameHash(args.proposalId, action.proposalId));
    case 'acceptReview': return coordinator('ReviewAccepted', args => sameHash(args.proposalId, action.proposalId) && by('assignedReviewer', account)(args));
    case 'recordDecision': return coordinator('DecisionForwarded', args => sameHash(args.reviewId, action.reviewId) && by('assignedReviewer', account)(args)
      && args.approved === action.approved && sameHash(args.rationaleHash, action.rationaleHash));
    case 'settleTimeout': return coordinator('ReviewSettled', args => sameHash(args.reviewId, action.reviewId));
    case 'claimRewards': return coordinator('RewardPaid', by('assignedReviewer', account));
    case 'closeProjectBudget': return coordinator('ProjectBudgetClosed', args => sameHash(args.projectId, action.projectId));
    case 'claimProjectRefund': return coordinator('RewardRefunded', args => sameHash(args.projectId, action.projectId));
  }
}

export const credentialIssueOutcome = (credential: Address, abi: readonly unknown[], projectId: Hash): OutcomeCheck =>
  emitted(credential, abi, 'CredentialIssued', args => sameHash(args.projectId, projectId));

export const projectCreationOutcome = (registry: Address, projectId: Hash, creator: Address): OutcomeCheck =>
  emitted(registry, projectRegistryAbi, 'ProjectCreated', args => sameHash(args.projectId, projectId) && by('creator', creator)(args));
