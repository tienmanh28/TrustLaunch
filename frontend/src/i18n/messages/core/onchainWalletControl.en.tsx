import type {ReactNode} from 'react';
import type vi from './onchainWalletControl.vi';

const en: typeof vi = {
  waiting: <>Waiting<span className="wallet-pending-name"> for MetaMask</span>…</>,
  connect: 'Connect wallet',
  status: 'Wallet status',
  authorized: 'Account access granted.',
  found: "Wallet found. Account access hasn't been granted yet.",
  checking: 'Checking for a wallet in your browser.',
  networks: (chainLabel: ReactNode, chain: ReactNode, part: ReactNode) => <>App network: {chainLabel} ({chain}). Current wallet network: {part}.</>,
  unverified: 'Not verified',
  wrongNetwork: 'Your wallet is on a different network. Open MetaMask, switch to Sepolia, then read the wallet again.',
  pending: "MetaMask is waiting for your confirmation. Open the extension to approve or cancel the request. There's no need to press connect again.",
  refresh: 'Read wallet again',
  disconnect: 'Disconnect wallet',
  switchFirst: (chainLabel: ReactNode, chain: ReactNode, walletChainLabel: ReactNode, detectedChainId: ReactNode) => <>App network: {chainLabel} ({chain}). Current wallet network: {walletChainLabel} ({detectedChainId}). Switch MetaMask to {chainLabel} before you make a transaction.</>,
};

export default en;
