import type {ReactNode} from 'react';
import {plural} from '../../text';
import type vi from './activityPage.vi';

const en: typeof vi = {
  allTypes: 'All event types',
  typeContribution: 'Contribution',
  typeVote: 'Vote cast',
  typeRelease: 'Milestone payout',
  typeRefund: 'Escrow refund withdrawal',
  typeCreated: 'Campaign created',
  typeProof: 'Evidence submitted',
  allProjects: 'All projects',
  eyebrow: 'Simulated data in your browser',
  title: 'Simulated activity log',
  intro: 'Follow several demo projects. The addresses, transaction hashes and times are examples, not Sepolia evidence.',
  searchLabel: 'Find an activity',
  searchPlaceholder: 'Search by wallet address (0x…), transaction hash (tx hash) or event name',
  typeLabel: 'Event type',
  projectLabel: 'Project',
  found: (count: ReactNode) => <>{count} {plural(count,'simulated activity','simulated activities')} found</>,
  resetFilters: 'Reset the filters',
  emptyTitle: 'No matching events',
  emptyText: 'Try changing the search, or choose all event types.',
  simulated: 'Simulated',
  actor: (actorAddress: ReactNode) => <>By: demo wallet <span className="font-mono text-slate-600 dark:text-slate-300">{actorAddress}</span></>,
  value: (amountUSDC: ReactNode) => <>Value: <strong className="font-sans tabular-nums text-slate-700 dark:text-slate-200">{amountUSDC} USDC</strong></>,
  demoRecord: 'Demo data · no explorer transaction',
  demoCode: (txHash: ReactNode) => <>Demo code: {txHash}</>,
};

export default en;
