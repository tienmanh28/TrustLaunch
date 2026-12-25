import type {Address, Hash, PublicClient, TransactionReceipt} from 'viem';
import type {OutcomeCheck} from './actionOutcome';
import {notExecutedText, receiptMatchesSubmission, TransactionFlowError} from './transactions';
import {messages} from '../i18n';

const t = () => messages('core').submissionCheck;

/** Reads the receipt again without sending anything; a successful receipt must still carry the event of the action. */
export async function recheckSubmission(client: Pick<PublicClient, 'getTransactionReceipt' | 'getBlock'>, hash: Hash, outcome: OutcomeCheck): Promise<TransactionReceipt> {
  const receipt = await client.getTransactionReceipt({hash});
  if (!receiptMatchesSubmission(receipt, hash)) {
    throw new TransactionFlowError('confirmation_unknown', new Error('Receipt does not prove the submitted transaction outcome'), hash);
  }
  if (typeof receipt.blockNumber !== 'bigint' || receipt.blockNumber < 0n
      || typeof receipt.blockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(receipt.blockHash)) throw new Error(t().receiptNoBlock);
  const canonical = await client.getBlock({blockNumber: receipt.blockNumber});
  if (!canonical.hash || canonical.hash.toLowerCase() !== receipt.blockHash.toLowerCase())
    throw new Error(t().receiptNotCanonical);
  if (receipt.status === 'success') {
    if (!Array.isArray(receipt.logs)) throw new TransactionFlowError('confirmation_unknown', new Error('Receipt has no logs; the action outcome is unproven'), hash);
    if (!outcome(receipt)) throw new TransactionFlowError('not_executed', new Error(notExecutedText()), hash, receipt.blockNumber);
  }
  return receipt;
}

type NonceReader = Pick<PublicClient, 'getTransactionCount'>;
/** How many transactions the wallet has sent, including those still waiting. Read right before the wallet is asked. */
export const countSent = (client: NonceReader, account: Address) => client.getTransactionCount({address: account, blockTag: 'pending'});
/** For a wallet that never answered: has the account sent anything since `before`? Throws when the chain cannot be read. */
export async function sentSince(client: NonceReader, account: Address, before: number): Promise<'nothing' | 'waiting' | 'mined'> {
  const [mined, all] = await Promise.all([client.getTransactionCount({address: account, blockTag: 'latest'}), countSent(client, account)]);
  return mined > before ? 'mined' : all > before ? 'waiting' : 'nothing';
}
