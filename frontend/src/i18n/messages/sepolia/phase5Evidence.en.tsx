import type {ReactNode} from 'react';
import type vi from './phase5Evidence.vi';

const en: typeof vi = {
  title: 'Tokens, vesting and governance · Phase 5 evidence',
  intro: (acceptedOn: ReactNode) => <>The Owner accepted the sandbox on {acceptedOn}: 17 transactions were verified and one step was skipped with the Owner's permission. This isn't a token launch or a mainnet treasury.</>,
  snapshot: (blockNumber: ReactNode, chainId: ReactNode) => <>Acceptance snapshot at block {blockNumber}, chain {chainId}; this is historical data from the acceptance report, not current balances or status.</>,
  tryVesting: 'Try the vesting demo',
  tryGovernance: 'Try the governance demo',
  contracts: 'Deployed sandbox contracts',
  steps: '18 acceptance steps',
  skipped: "Skipped with the Owner's approval: the 20-block window ended before Vote Against was signed. The accepted tally is 0 / 600 / 0; the second voter didn't vote.",
  footer: "These links open public Sepolia data. The website doesn't create or send transactions in this flow.",
};

export default en;
