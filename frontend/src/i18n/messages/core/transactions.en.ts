import type {Value} from '../../text';
import type vi from './transactions.vi';

const en: typeof vi = {
  rejected: 'You declined the request in your wallet.',
  notExecuted: "Your wallet's transaction was included in a block, but the action was not carried out: the TrustLaunch contract recorded nothing. The wallet may have wrapped the action in “Redeem Delegations” and the inner part failed. Read the state again before you retry.",
  receiptReverted: 'The transaction was included in a block but failed (reverted).',
  submissionUnknown: "We don't know yet whether your wallet sent the transaction. Check the activity in your wallet. Do not send it again or reload this page until you have checked.",
  simulationFailed: (reason: Value) => `The test run of this transaction failed, so your wallet was not asked to send it. ${reason}`,
  preparationFailed: (reason: Value) => `The check before sending failed, so your wallet was not asked to send the transaction. ${reason}`,
  confirmationUnknown: 'This transaction is not confirmed yet. Open the explorer link to check it before you retry.',
  wrongNetwork: (actual: Value, expected: Value) => `Your wallet is on another network (chain ID ${actual}). Switch to chain ID ${expected}.`,
  insufficientEth: 'This wallet does not have enough ETH to pay the network fee for this transaction.',
  rpcBusy: 'The RPC server is overloaded (429). Wait a moment, then read again.',
  rpcUnreadable: 'Could not read data from the RPC server. Read again in a few minutes.',
  rpcUnexplained: 'The RPC server or your wallet reported an error without a clear cause. Read the state again before you continue.',
  unfinished: 'This step was not completed, and the result of the transaction is not known.',
  chainRequired: (expectedChainId: Value) => `This step needs the network with chain ID ${expectedChainId}`,
};

export default en;
