import type {Value} from '../../text';
import type vi from './gateway.vi';

const en: typeof vi = {
  noWallet: 'This tab has no browser wallet. Open the page in Chrome, Edge or Firefox with MetaMask or another compatible wallet turned on, then try again.',
  wrongRpcChain: (actual: Value, chainId: Value) => `The RPC server is on chain ${actual}, but the configuration needs chain ${chainId}.`,
  noBytecode: 'No contract code (bytecode) was found at the configured address on the selected network.',
  tokenMismatch: "The escrow's fundingToken does not match the MockUSDC in the configuration.",
  noActivationDeadline: "The v2 escrow did not return an activation deadline, so this data can't be trusted yet.",
  walletUnverified: 'The wallet has not been verified. Read the blockchain again before signing.',
  sessionChanged: 'The wallet session has changed. Prepare this step again.',
  walletMismatch: (account: Value, chainId: Value, account2: Value, detectedChainId: Value) => `The wallet or account does not match: this step needs ${account} on chain ${chainId}, but found ${account2} on ${detectedChainId}. No transaction has been sent.`,
  noAccount: 'no account',
  providerChanged: 'The wallet provider has changed. Read the blockchain again before signing.',
  activationChanged: 'The data checked for activation has changed. Read the blockchain again.',
  receiptNoBlock: 'The receipt does not have a block that can be verified yet.',
  receiptNotCanonical: 'The receipt is not on the canonical chain yet.',
};

export default en;
