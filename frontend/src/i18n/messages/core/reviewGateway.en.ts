import type vi from './reviewGateway.vi';

const en: typeof vi = {
  snapshotBehind: 'The RPC server has not reached the block that confirmed the transaction yet, so the stake figures may be old.',
  policyUnsupported: 'This review policy setup is not supported yet.',
  escrowUnsupported: 'The setup of the contract that holds the funds does not match.',
  reorg: 'The blockchain was reorganized while the stake figures were being read. Read the blockchain again.',
  sessionChanged: 'The wallet session has changed. Prepare this step again before signing.',
  providerChanged: 'The wallet provider has changed. Read the blockchain again before signing.',
  accountChanged: 'The wallet account has changed. Read the blockchain again before signing.',
  budgetChanged: 'The budget has changed. Confirm it again.',
  attemptChanged: 'The milestone or the review round has changed.',
  rationaleHash: 'The fingerprint (hash) of the decision reason must be a non-zero bytes32 value.',
  invitationChanged: 'The invitation has changed or is closed.',
  receiptNoBlock: 'The receipt does not have a block that can be verified yet.',
  receiptNotCanonical: 'The receipt is not on the canonical chain yet.',
};

export default en;
