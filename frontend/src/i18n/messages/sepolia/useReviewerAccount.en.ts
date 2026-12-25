import type {Value} from '../../text';
import type vi from './useReviewerAccount.vi';

const en: typeof vi = {
  chainUnread: "The chain couldn't be read yet; try Read again from chain.",
  walletDisconnected: 'The wallet was disconnected, so what you were typing for that wallet was cleared. Reconnect to continue.',
  wrongNetwork: 'The wallet is on another network, so what you were typing was cleared. Switch the wallet back to the right network to continue.',
  userRejected: 'You rejected the request in your wallet',
  receiptReverted: 'The receipt confirms that the transaction was reverted.',
  reverted: 'The transaction was reverted.',
  walletSwitched: (slice: Value, slice2: Value) => `The wallet switched to ${slice}…${slice2}, so what you were typing for the previous wallet was cleared.`,
};

export default en;
