import type vi from './useVesting.vi';

const en: typeof vi = {
  contextNotSaved: "The transaction context couldn't be saved. Keep this page open and copy the hash before you leave.",
  stateUnverified: "The RPC/state couldn't be verified. Claiming is blocked; try Read again from chain.",
  recheckFailed: "The receipt/event/state couldn't be reconciled. Keep the hash and don't send a new claim.",
  previousClaimUnresolved: "The previous claim hasn't been reconciled; don't send it again.",
  readingState: 'Reading the state from chain.',
  noSnapshot: 'No verified snapshot yet.',
  connectToClaim: 'Connect a wallet to send the claim.',
  wrongNetwork: 'The wallet is on the wrong network; switch to local Anvil (31337).',
  vaultNotFunded: "The vault isn't funded.",
  nothingToClaim: 'No tokens to claim yet.',
};

export default en;
