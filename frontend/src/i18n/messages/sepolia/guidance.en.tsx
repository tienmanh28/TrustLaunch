import type {ReactNode} from 'react';
import type vi from './guidance.vi';

const en: typeof vi = {
  explain: (term: ReactNode) => <>{term} · Explanation</>,
  progress: 'Progress',
  step: (current: ReactNode, total: ReactNode) => <>Step {current} / {total}</>,
  actionLabel: 'What this action does',
  whatTitle: 'What are you about to do?',
  moneyTitle: 'Does any money move?',
  signTitle: 'Do you need to sign a transaction?',
  sign: 'Yes. Your wallet will ask you to confirm one transaction; the gas fee is separate.',
  afterTitle: 'What happens after this step?',
  irreversible: 'Continue only if the wallet and the network are right. A confirmed transaction has no undo button.',
  web3Details: 'Web3 details',
  nextStep: 'NEXT STEP',
  loading: "Reading and checking the data. It's too early to say the list is empty.",
  empty: "There's no matching data for this wallet right now.",
  error: "The data couldn't be read. This doesn't mean the list is empty.",
  stale: 'The earlier data is being checked again. Financial actions are paused.',
  dataState: 'Data status',
  refresh: 'Refresh data',
  overloaded: "The data service is overloaded. Wait a moment, then refresh; don't resend a transaction to try to fix this.",
  wrongNetwork: "You're on another network, or the network couldn't be verified. Switch to the project's network, then refresh.",
  rejected: 'You cancelled the request in your wallet. If you already have a transaction hash, check the receipt before you send again.',
  insufficient: "Check your wallet's mUSDC balance, available collateral and gas fee before you try again.",
  unfinished: "The action isn't complete. Refresh the status; if you have a transaction hash, check the receipt before you send again.",
  glossary: 'Web3 terms explained',
};

export default en;
