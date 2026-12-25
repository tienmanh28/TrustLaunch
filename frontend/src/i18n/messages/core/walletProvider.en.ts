import type {Value} from '../../text';
import type vi from './walletProvider.vi';

const en: typeof vi = {
  timeout: (method: Value, timeoutMs: Value) => `The wallet did not respond to ${method} within ${timeoutMs} seconds. The request may still be waiting in MetaMask. Check your wallet before you try again.`,
  staleBinding: 'The wallet provider or session has changed or is no longer present, so the wallet is not verified. Read again before you prepare this step.',
  eip6963Wallet: 'EIP-6963 wallet',
  injectedWallet: 'Injected wallet',
  unknownWallet: 'window.ethereum (wallet not identified)',
  noWallet: 'This tab has no EIP-1193 wallet. Open it in a browser with MetaMask.',
  sessionChanged: 'The wallet session has changed. Prepare this step again before signing.',
  neverResend: 'A request with an unknown result is not sent again. Check the activity in your wallet.',
  stillOtherNetwork: (detectedChainId: Value, expectedChainId: Value) => `MetaMask received the request to switch networks, but the wallet is still on another network (chain ID ${detectedChainId}). Chain ID ${expectedChainId} is needed. No transaction has been sent.`,
  stillNotSepolia: (detectedChainId: Value, SEPOLIA_CHAIN_ID: Value) => `MetaMask received the request to switch networks, but the wallet is still on another network (chain ID ${detectedChainId}). Sepolia (chain ID ${SEPOLIA_CHAIN_ID}) is needed. No transaction has been sent.`,
  accountChanged: (expectedAccount: Value) => `The wallet changed to another account after switching networks. Account ${expectedAccount} is needed. No transaction has been sent.`,
};

export default en;
