import type {ReactNode} from 'react';
import type {Value} from '../../text';
import type vi from './voteModal.vi';

const en: typeof vi = {
  noWalletTitle: 'No simulated wallet connected',
  noWalletText: "Connect the simulated wallet to try voting. You don't need a signature from a real wallet.",
  noRightTitle: "You can't vote",
  noRightText: 'You need to put Mock USDC into this project before you can review its milestones.',
  votedTitle: (part: Value) => `Simulated vote: ${part}`,
  approveCaps: 'APPROVE',
  rejectCaps: 'REJECT',
  votedText: (userVotingPower: Value) => `A weight of ${userVotingPower} Mock USDC was recorded in the demo data. No blockchain transaction was sent.`,
  title: 'Simulated milestone vote',
  description: (title: Value) => `Demo project: ${title}. Your vote only updates this browser. It doesn't replace the reviewer's decision on Sepolia.`,
  cancel: 'Cancel',
  submit: 'Record simulated vote',
  milestone: 'Milestone under review:',
  payout: (amountUSDC: ReactNode, releasePercentage: ReactNode) => <>Sample payout: <strong className="text-teal-600 dark:text-teal-400 font-sans tabular-nums">{amountUSDC} Mock USDC</strong> ({releasePercentage}%)</>,
  votingPower: 'Your voting power:',
  basedOn: (userVotingPower: ReactNode) => <>(Based on the {userVotingPower} Mock USDC you put in)</>,
  backersOnly: 'Only people who put money into this project can vote on a payout.',
  choice: 'Your choice:',
  approve: 'APPROVE',
  approveHint: 'Approve in the demo',
  reject: 'REJECT',
  rejectHint: 'Ask for more work',
};

export default en;
