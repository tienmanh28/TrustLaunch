import type {ReactNode} from 'react';
import {plural} from '../../text';
import type vi from './milestoneTimeline.vi';

const en: typeof vi = {
  milestone: (order: ReactNode) => <>MILESTONE {order}</>,
  due: (deadline: ReactNode) => <>Due: {deadline}</>,
  proof: 'Proof of delivery:',
  submitted: (submittedAt: ReactNode) => <>Submitted: {submittedAt}</>,
  votingOpen: 'Community vote open',
  votingResult: 'Final vote result',
  votingEnds: (endsAt: ReactNode) => <>Ends: {endsAt}</>,
  votesFor: (votesFor: ReactNode) => <>Approve: {votesFor}</>,
  votesAgainst: (votesAgainst: ReactNode) => <>Reject: {votesAgainst}</>,
  totalVotes: (totalVoters: ReactNode) => <>Total votes: {totalVoters} {plural(totalVoters,'wallet','wallets')}</>,
  quorum: (quorumPercentage: ReactNode) => <>Quorum reached: {quorumPercentage}%</>,
  youVoted: (part: ReactNode) => <>You voted ({part})</>,
  approve: 'Approve',
  reject: 'Reject',
  canVote: 'You can vote based on the Mock USDC you put in.',
  changeVote: 'Change vote',
  voteNow: 'Vote now',
  paidOut: (amountUSDC: ReactNode, releasedAt: ReactNode) => <>{amountUSDC} Mock USDC paid out on {releasedAt}</>,
  demoOnly: 'Demo data · no explorer transaction',
};

export default en;
