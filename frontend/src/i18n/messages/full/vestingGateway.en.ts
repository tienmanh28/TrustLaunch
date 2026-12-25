import type vi from './vestingGateway.vi';

const en: typeof vi = {
  codeMismatch: "The contract code doesn't match the local Phase 5 build.",
  immutableReferencesInconsistent: 'The immutable references are inconsistent; the contract is rejected.',
  immutableValuesMismatch: "The immutable runtime values don't match the vault's getters.",
  runtimeMismatch: "The runtime contract doesn't match the verified Phase 5 build.",
  notAnvil: "The RPC isn't Anvil chain 31337; the action is blocked.",
  blockTooOld: "The RPC hasn't returned a recent enough block.",
  snapshotInconsistent: "The vesting snapshot is inconsistent; claiming isn't allowed.",
  snapshotChanged: 'The snapshot block changed; read the chain again.',
  sessionChanged: 'The wallet/session has changed; prepare the claim again.',
  providerChanged: 'The provider has changed.',
  wrongAccountOrChain: 'Wrong account or chain; prepare the claim again on Anvil.',
  nothingToClaim: 'There are no tokens to claim at the current block.',
  previousClaimUnresolved: "The previous claim hasn't been reconciled; don't send it again.",
  previewMismatch: "The claim preview doesn't match the configuration.",
  previewNotCanonical: 'The preview snapshot is no longer canonical.',
  claimStateChanged: 'The claim state has changed; read again and check the new preview.',
  transactionReplaced: 'The transaction was replaced; the original hash must be reconciled.',
  claimUnverified: "The claim couldn't be verified.",
  receiptNotMined: "The receipt doesn't prove that the transaction was mined.",
  receiptMismatch: "The receipt/transaction doesn't match the claim that was sent.",
  receiptLogMismatch: "The receipt log scope doesn't match the canonical claim.",
  noValidEvent: 'The receipt has no valid Claimed event/state.',
  receiptBlockChanged: 'The receipt block has changed.',
};

export default en;
