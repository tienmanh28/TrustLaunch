import type vi from './useGovernance.vi';

const en: typeof vi = {
  contextNotSaved: "The transaction context couldn't be saved; keep this page open and copy the hash.",
  recheckFailed: "The receipt/event/state couldn't be fully verified; keep the hash and don't send again.",
  previousUnresolved: "The previous transaction hasn't been reconciled.",
  readingState: 'Reading the canonical state.',
  unavailable: 'API/RPC unavailable; every action is blocked.',
  wrongChain: 'Wrong chain; use Anvil 31337.',
};

export default en;
