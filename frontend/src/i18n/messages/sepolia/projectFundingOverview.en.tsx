import type {ReactNode} from 'react';
import type vi from './projectFundingOverview.vi';

const en: typeof vi = {
  label: 'Funding and milestone overview',
  heading: 'RAISED / GOAL',
  state: (state: ReactNode) => <>Status: <strong>{state}</strong></>,
  percent: (toLocaleString: ReactNode) => <>{toLocaleString}% of the goal</>,
  milestone: 'Current milestone',
  evidence: 'Evidence',
  recorded: 'Recorded on-chain',
  notSubmitted: 'No evidence submitted yet',
  credit: 'Payout recorded',
  refundPool: (refund: ReactNode) => <>{refund} mUSDC left in the refund pool</>,
};

export default en;
