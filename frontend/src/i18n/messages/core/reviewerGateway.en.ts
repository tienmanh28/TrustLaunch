import type vi from './reviewerGateway.vi';

const en: typeof vi = {
  wrongRpcChain: 'The RPC server is set to the wrong chain.',
  behindReceipt: 'The RPC server has not reached the block that confirmed your transaction, so the stake figures are not up to date yet.',
  noBytecode: 'The code of the configured contracts could not be verified.',
  bindingMismatch: 'The configured contracts or token do not fit together. Transactions are not possible yet.',
  policyUnsupported: 'The staking rules in this configuration are not supported.',
  reorg: 'The blockchain was reorganized while the stake figures were being read. Read the blockchain again.',
  sessionChanged: 'The wallet session has changed. Prepare this step again before signing.',
  providerChanged: 'The wallet provider has changed. Read the blockchain again before signing.',
  accountChanged: 'The wallet account has changed. Read the blockchain again before signing.',
  receiptNoBlock: 'The receipt does not have a block that can be verified yet.',
  receiptNotCanonical: 'The receipt is not on the canonical chain yet.',
};

export default en;
