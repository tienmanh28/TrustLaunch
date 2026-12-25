import type {Value} from '../../text';
import type vi from './registryGateway.vi';

const en: typeof vi = {
  noRegistry: 'No Registry was found on the selected network.',
  tokenMismatch: 'The Registry uses a different funding token from the one in the configuration.',
  wrongRpcChain: (actual: Value, chainId: Value) => `The RPC server is on chain ${actual}, but the configuration needs chain ${chainId}.`,
  noWallet: 'No EIP-1193 wallet was found.',
  sessionChanged: 'The wallet session has changed. Check and confirm the project again before signing.',
  accountChanged: 'The wallet account has changed. Check and confirm the terms again.',
  bindingMismatch: 'The Registry or the funding token does not match the configuration.',
  accountChangedBeforeSend: 'The wallet account changed before the transaction was sent.',
  chainChangedBeforeSend: (chainBeforeWrite: Value, chainId: Value) => `The wallet switched to chain ${chainBeforeWrite} before the transaction was sent. Chain ${chainId} is required. No transaction has been sent.`,
  receiptNoBlock: 'The receipt does not have a block that can be verified yet.',
  receiptNotCanonical: 'The receipt is not on the canonical chain yet.',
  noCreatedEvent: 'The receipt has no ProjectCreated event that matches the creator and the project ID.',
  registryDataMismatch: 'After the transaction, the Registry data does not match the receipt or the metadata.',
  escrowTermsMismatch: 'After the transaction, the escrow terms do not match what was signed.',
  milestoneMismatch: 'After the transaction, the escrow milestones do not match what was signed.',
  createdButUnread: (readableError: Value) => `The transaction succeeded, but the project could not be read back yet: ${readableError} Do not send it again. Open the explorer to check, then read this page again.`,
  invalidPage: 'This page of projects is not valid.',
  projectMismatch: 'The project data in the Registry does not match the escrow.',
  metadataCountMismatch: 'The number of milestones in the metadata does not match the escrow.',
  metadataCriteriaMismatch: 'The milestone criteria in the metadata do not match the escrow.',
};

export default en;
