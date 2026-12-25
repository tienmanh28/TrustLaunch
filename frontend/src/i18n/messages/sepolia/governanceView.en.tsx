import type {ReactNode} from 'react';
import type {Value, Wrap} from '../../text';
import type vi from './governanceView.vi';

const en: typeof vi = {
  phaseAwaitingSignature: 'Waiting for wallet confirmation',
  phaseReverted: "Receipt reverted; the transaction didn't succeed",
  phaseConfirmationUnknown: "Receipt/state not clear; don't send it again",
  phaseSubmissionUnknown: "The result of sending isn't clear; don't send it again",
  phasePreparationFailed: 'Preflight failed; nothing sent',
  phaseSimulationFailed: 'Simulation failed; nothing sent',
  votingOnlyMode: 'Voting-only · no execution',
  quorumPending: (term: Wrap) => <>Voting power hasn't been fixed yet ({term('snapshot')})</>,
  quorumReached: 'reached',
  quorumNotReached: 'not reached',
  executionUnverified: 'execution not verified',
  timelockDelay: (term: Wrap, minDelay: ReactNode, eta: ReactNode, remaining: ReactNode) => <>{term('Timelock')} delay: {minDelay} seconds · estimated execution time (ETA) {eta} · {remaining} seconds left at the chain block</>,
  timelockReady: (ready: ReactNode, done: ReactNode) => <>Ready: {ready} · Done: {done}. Browser time doesn't decide eligibility.</>,
  queueProposal: 'Queue the proposal',
  executeProposal: 'Execute the proposal',
  demoNote: "DEMO · offline fixture · non-financial sandbox. It doesn't read the chain, sign or send transactions.",
  votingOnlyGovernor: 'Voting-only; no queue/execute',
  useDemoWallet: 'Use the demo wallet',
  demoWallet: 'Demo wallet',
  walletDisconnected: 'No demo wallet is connected on this page yet. You can read everything without one.',
  demoFixture: 'Simulated fixture',
  demoNoLiveData: 'No API or live chain data.',
  apiAsOf: (apiBlock: Value) => `API as of ${apiBlock} · not finalized acceptance yet.`,
  votingPowerTitle: (term: Wrap) => <>Voting power {'&'} delegation ({term('delegate')})</>,
  votingPowerNote: (thresholdPower: ReactNode, threshold: ReactNode) => <>A balance doesn't become voting power by itself. Vote eligibility uses the delegated power at the proposal snapshot. Threshold past votes: {thresholdPower} / {threshold}</>,
  fixedTarget: (sandbox: ReactNode) => <>Fixed target: {sandbox} · setDisplayPageSize(uint256) · value 0 ETH · single action</>,
  proposalNotIndexed: "This proposal hasn't been indexed in this scope; there is no write action.",
  notExecuted: (pageSize: ReactNode, size: ReactNode) => <>displayPageSize: {pageSize} → {size} · not executed yet</>,
  noWalletRequest: 'no request is sent to the wallet.',
  recheckBeforeWallet: 'it will be checked again before the wallet request.',
  previewOnly: 'Preview only · no transaction is sent',
  noHash: "none yet; don't assume it failed",
  checkWalletHistory: "Check your wallet history. Keep this page open and don't send it again.",
};

export default en;
