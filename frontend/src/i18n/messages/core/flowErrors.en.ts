import type {Value} from '../../text';
import type vi from './flowErrors.vi';

const en: typeof vi = {
  faucetOnce: 'Each wallet can only get test tokens once every 24 hours, up to 10,000 in total. Please come back later.',
  rejectedTitle: 'You declined',
  rejected: "You declined. Nothing was sent and your money is still in your wallet. Press the button again when you're ready.",
  revertedTitle: "The transaction didn't go through",
  reverted: (part: Value) => `The blockchain rejected this action. Your mUSDC wasn't moved, you only paid a small network fee. ${part} This page has read the latest numbers. Take a look, then try again.`,
  notExecutedTitle: "Your wallet sent it, but the action wasn't carried out",
  notExecuted: "The contract recorded nothing. Your mUSDC wasn't moved, you only paid a small network fee. Check the numbers, then try again.",
  unknownTitle: "We couldn't read the result",
  unknown: "The transaction was sent, but this page couldn't read the result yet. Don't send it again. Wait a moment, then press Check again.",
  submissionTitle: 'Not sure whether your wallet sent it',
  submission: "Don't send it again yet. Open your wallet, look at Activity, and close any signing window that's still open. Then press the button below. This page checks the blockchain before it lets you try again.",
  networkTitle: 'Your wallet is on another network',
  network: 'Nothing was sent. Switch your wallet to the right network, then press the button again.',
  notSentTitle: "It couldn't be sent",
  notSent: (reason: Value) => `Nothing was sent and your money is still in your wallet. Reason: ${reason}`,
};

export default en;
