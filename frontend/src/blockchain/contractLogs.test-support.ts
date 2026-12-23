import {encodeAbiParameters, encodeEventTopics, parseAbi, type Address, type Hash} from 'viem';

// Written from the `emit` statements in contracts/src, independently of actionOutcome.ts. It plays the contract:
// given the call that a wallet carried out (directly or inside DelegationManager), it returns the logs that call leaves.
const events = parseAbi([
  'event Transfer(address indexed from, address indexed to, uint256 amount)',
  'event Approval(address indexed owner, address indexed spender, uint256 amount)',
  'event FaucetClaimed(address indexed account, uint256 amount)',
  'event ContributionReceived(address indexed contributor, uint256 requestedAmount, uint256 receivedAmount)',
  'event ProjectActivated(uint256 fundedAmount, uint256 activatedAt)',
  'event EvidenceSubmitted(uint256 indexed milestoneId, uint8 indexed attempt, bytes32 evidenceHash, string evidenceURI, uint256 reviewDeadline)',
  'event MilestoneDecisionRecorded(uint256 indexed milestoneId, bool approved, uint8 rejectionCount)',
  'event MilestoneFinalized(uint256 indexed milestoneId, uint256 releaseCredit)',
  'event ProjectMadeRefundable(uint8 indexed reason, uint256 refundPool)',
  'event CreatorWithdrawal(address indexed creator, uint256 amount)',
  'event RefundClaimed(address indexed contributor, uint256 principal, uint256 amount)',
  'event ProjectRegistered(bytes32 indexed projectId, address indexed escrow, address indexed creator, uint256 budget, bytes32 policyHash)',
  'event ReviewProposed(bytes32 indexed proposalId, bytes32 indexed reviewId, address indexed proposedReviewer, bytes32 projectId, uint256 milestoneId, uint8 attempt, uint256 nonce, uint256 acceptBy, uint256 reviewDeadline, bytes32 evidenceHash, bytes32 criteriaHash)',
  'event ProposalClosed(bytes32 indexed proposalId, bytes32 indexed reviewId, uint8 reason)',
  'event ReviewAccepted(bytes32 indexed reviewId, bytes32 indexed proposalId, address indexed assignedReviewer, bytes32 projectId, uint256 milestoneId, uint8 attempt, uint256 deadline)',
  'event DecisionForwarded(bytes32 indexed reviewId, address indexed assignedReviewer, address indexed escrow, bool approved, bytes32 rationaleHash)',
  'event ReviewSettled(bytes32 indexed reviewId, address indexed assignedReviewer, bytes32 indexed projectId, uint8 outcome, uint256 rewardCredited, uint256 slashAmount, uint256 bondReleased)',
  'event RewardPaid(address indexed assignedReviewer, uint256 amount)',
  'event RewardRefunded(bytes32 indexed projectId, address indexed creator, uint256 amount)',
  'event ProjectBudgetClosed(bytes32 indexed projectId, address indexed creator, uint256 refundableAmount)',
  'event ReviewerStaked(address indexed reviewer, uint256 amount)',
  'event WithdrawalRequested(address indexed reviewer, uint256 amount, uint256 readyAt)',
  'event WithdrawalCancelled(address indexed reviewer, uint256 amount)',
  'event StakeWithdrawn(address indexed reviewer, uint256 amount)',
  'event SlashCreditClaimed(address indexed beneficiary, uint256 amount)',
  'event CredentialIssued(uint256 indexed tokenId, bytes32 indexed projectId, address indexed creator, address escrow, uint256 fundingGoal, uint256 milestoneCount, uint256 issuedAtBlock)',
]);
export type TestLog = {address: Address; topics: Hash[]; data: Hash; removed: boolean};
const ID = `0x${'7'.repeat(64)}` as const, OTHER = `0x${'6'.repeat(40)}` as const;

export function eventLog(address: Address, name: (typeof events)[number]['name'], args: readonly unknown[]): TestLog {
  const item = events.find(event => event.name === name)!;
  const inputs = item.inputs as readonly {name: string; type: string; indexed?: boolean}[];
  const indexed = Object.fromEntries(inputs.flatMap((input, i) => input.indexed ? [[input.name, args[i]]] : []));
  return {address, removed: false, topics: encodeEventTopics({abi: [item], eventName: name, args: indexed} as never) as Hash[],
    data: encodeAbiParameters(inputs.filter(input => !input.indexed), args.filter((_, i) => !inputs[i].indexed))};
}

export type TestCall = {account: Address; address: Address; functionName: string; args?: readonly any[]};
export function contractLogs({account, address, functionName, args = []}: TestCall): TestLog[] {
  const log = (name: Parameters<typeof eventLog>[1], values: readonly unknown[]) => [eventLog(address, name, values)];
  switch (functionName) {
    case 'faucet': return [...log('Transfer', [`0x${'0'.repeat(40)}`, account, 1_000_000_000n]), ...log('FaucetClaimed', [account, 1_000_000_000n])];
    case 'approve': return log('Approval', [account, args[0], args[1]]);
    case 'contribute': return log('ContributionReceived', [account, args[0], args[0]]);
    case 'activateProject': return log('ProjectActivated', [100n, 1n]);
    case 'triggerFundingRefund': return log('ProjectMadeRefundable', [0, 100n]);
    case 'submitEvidence': return log('EvidenceSubmitted', [args[0], 1, args[1], args[2], 99n]);
    case 'approveMilestone': return log('MilestoneDecisionRecorded', [args[0], true, 0]);
    case 'rejectMilestone': return log('MilestoneDecisionRecorded', [args[0], false, 1]);
    case 'processMilestoneTimeout': return log('ProjectMadeRefundable', [1, 100n]);
    case 'finalizeMilestone': return log('MilestoneFinalized', [args[0], 100n]);
    case 'withdrawReleasedFunds': return log('CreatorWithdrawal', [account, 100n]);
    case 'claimRefund': return log('RefundClaimed', [account, 100n, 100n]);
    case 'registerProject': return log('ProjectRegistered', [args[0], OTHER, account, 20n, ID]);
    case 'proposeReview': return log('ReviewProposed', [ID, ID, args[2], args[0], args[1], 1, 0n, 9n, 9n, ID, ID]);
    case 'cancelProposal': case 'expireProposal': return log('ProposalClosed', [args[0], ID, 1]);
    case 'acceptReview': return log('ReviewAccepted', [ID, args[0], account, ID, 0n, 1, 9n]);
    case 'recordDecision': return log('DecisionForwarded', [args[0], account, OTHER, args[1], args[2]]);
    case 'settleTimeout': return log('ReviewSettled', [args[0], OTHER, ID, 2, 0n, 10n, 90n]);
    case 'claimRewards': return log('RewardPaid', [account, 10n]);
    case 'claimProjectRefund': return log('RewardRefunded', [args[0], account, 10n]);
    case 'closeProjectBudget': return log('ProjectBudgetClosed', [args[0], account, 0n]);
    case 'stake': return log('ReviewerStaked', [account, args[0]]);
    case 'requestWithdraw': return log('WithdrawalRequested', [account, args[0], 9n]);
    case 'cancelWithdraw': return log('WithdrawalCancelled', [account, 10n]);
    case 'withdraw': return log('StakeWithdrawn', [account, 10n]);
    case 'claimSlashCredit': return log('SlashCreditClaimed', [account, 10n]);
    case 'issue': return log('CredentialIssued', [1n, args[0], OTHER, OTHER, 10n, 1n, 5n]);
    default: throw new Error(`contractLogs: unknown function ${functionName}`);
  }
}
/** Logs of the most recent call that the gateway under test simulated. */
export function lastSimulatedLogs(simulate: {mock: {calls: any[][]}}): TestLog[] {
  return contractLogs(simulate.mock.calls.at(-1)![0]);
}
