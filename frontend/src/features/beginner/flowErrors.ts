import {reviewerErrorReason, type ReviewerAction} from '../../blockchain/reviewerModel';
import {isUserRejected, readableError, TransactionFlowError, WrongNetworkError} from '../../blockchain/transactions';
import type {FlowError, FlowTx} from './types';
import {messages} from '../../i18n';

const t = () => messages('core').flowErrors;

export function phaseOf(cause: unknown): FlowTx['phase'] {
  return cause instanceof TransactionFlowError ? cause.phase : cause instanceof WrongNetworkError ? 'wrong_network' : isUserRejected(cause) ? 'user_rejected' : 'preparation_failed';
}
/** These messages only wrap their cause; the reason itself is what a newcomer needs. */
const WRAPPED = ['simulation_failed', 'preparation_failed', 'reverted', 'not_executed'], NOT_SENT = ['simulation_failed', 'preparation_failed'];
function reasonOf(cause: unknown, action?: ReviewerAction): {text: string; technical: boolean} {
  const wrapped = cause instanceof TransactionFlowError && NOT_SENT.includes(cause.phase);
  const specific = action && !wrapped ? reviewerErrorReason(cause, action) : undefined;
  let inner = cause;
  while (inner instanceof TransactionFlowError && WRAPPED.includes(inner.phase)) inner = inner.cause;
  const text = specific || readableError(inner), own = inner instanceof Error ? (inner as Error & {shortMessage?: string}).shortMessage || inner.message : undefined;
  return {text, technical: text === own};
}
function words(cause: unknown, phase: FlowTx['phase'], action?: ReviewerAction): {title: string; text: string} {
  // Only the untranslated text of a library or contract error is searched, never a sentence written for the visitor.
  const {text: raw, technical} = reasonOf(cause, action), hidden = technical && /revert/.test(raw) && !/faucet/i.test(raw);
  // A contract reason that a newcomer meets often, in everyday words. Everything else keeps the site's own text.
  const everyday = technical && /FaucetCooldown|faucet/i.test(raw), reason = everyday ? t().faucetOnce : raw;
  if (phase === 'user_rejected') return {title: t().rejectedTitle, text: t().rejected};
  if (phase === 'reverted') return {title: t().revertedTitle, text: t().reverted(hidden ? '' : reason)};
  if (phase === 'not_executed') return {title: t().notExecutedTitle, text: t().notExecuted};
  if (phase === 'confirmation_unknown') return {title: t().unknownTitle, text: t().unknown};
  if (phase === 'submission_unknown') return {title: t().submissionTitle, text: t().submission};
  if (phase === 'wrong_network') return {title: t().networkTitle, text: t().network};
  return {title: t().notSentTitle, text: t().notSent(reason)};
}
/** Says what happened, whether the money moved, and what to press next. The words are read when shown, so they follow the language. */
export function explain(cause: unknown, action?: ReviewerAction): FlowError {
  const phase = phaseOf(cause);
  return {phase, get title() {return words(cause, phase, action).title;}, get text() {return words(cause, phase, action).text;}};
}
