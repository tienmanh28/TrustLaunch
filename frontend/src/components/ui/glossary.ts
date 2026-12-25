import {messages} from '../../i18n';

const t = () => messages('core').glossary;
// Shared beginner glossary: one short explanation per technical term, in the language of the page.
// It imports only the texts, so both Portfolio Public and Full DApp can use it. Read `explain` while rendering, not at import time.
export type GlossaryEntry = {key: string; term: string; explain: string};

export const glossary = [
  // The first 19 entries are the original beginnerGlossary (Guidance.tsx), word for word.
  {key: 'approve', term: 'Approve', get explain() {return t().approve;}},
  {key: 'escrow', term: 'Escrow', get explain() {return t().escrow;}},
  {key: 'stake', term: 'Stake', get explain() {return t().stake;}},
  {key: 'collateral', term: 'Collateral', get explain() {return t().collateral;}},
  {key: 'reviewer', term: 'Reviewer', get explain() {return t().reviewer;}},
  {key: 'evidence', term: 'Evidence', get explain() {return t().evidence;}},
  {key: 'evidence-hash', term: 'Evidence hash', get explain() {return t().evidenceHash;}},
  {key: 'cid', term: 'CID', get explain() {return t().cid;}},
  {key: 'ipfs', term: 'IPFS', get explain() {return t().ipfs;}},
  {key: 'slash', term: 'Slash', get explain() {return t().slash;}},
  {key: 'timeout', term: 'Timeout', get explain() {return t().timeout;}},
  {key: 'refundable', term: 'Refundable', get explain() {return t().refundable;}},
  {key: 'milestone', term: 'Milestone', get explain() {return t().milestone;}},
  {key: 'reward', term: 'Reward', get explain() {return t().reward;}},
  {key: 'wallet', term: 'Wallet', get explain() {return t().wallet;}},
  {key: 'network', term: 'Network', get explain() {return t().network;}},
  {key: 'gas', term: 'Gas', get explain() {return t().gas;}},
  {key: 'transaction-hash', term: 'Transaction hash', get explain() {return t().transactionHash;}},
  {key: 'smart-contract', term: 'Smart contract', get explain() {return t().smartContract;}},
  // New terms from the 2026-11-11 copy survey.
  {key: 'hash', term: 'hash', get explain() {return t().hash;}},
  {key: 'keccak-256', term: 'Keccak-256', get explain() {return t().keccak256;}},
  {key: 'commitment', term: 'commitment', get explain() {return t().commitment;}},
  {key: 'project-id', term: 'projectId', get explain() {return t().projectId;}},
  {key: 'token-id', term: 'tokenId', get explain() {return t().tokenId;}},
  {key: 'finalize', term: 'finalize', get explain() {return t().finalize;}},
  {key: 'receipt', term: 'receipt', get explain() {return t().receipt;}},
  {key: 'block', term: 'block', get explain() {return t().block;}},
  {key: 'rpc', term: 'RPC', get explain() {return t().rpc;}},
  {key: 'sepolia', term: 'Sepolia', get explain() {return t().sepolia;}},
  {key: 'musdc', term: 'mUSDC', get explain() {return t().musdc;}},
  {key: 'registry', term: 'Registry', get explain() {return t().registry;}},
  {key: 'coordinator', term: 'Coordinator', get explain() {return t().coordinator;}},
  {key: 'allowance', term: 'allowance', get explain() {return t().allowance;}},
  {key: 'quorum', term: 'quorum', get explain() {return t().quorum;}},
  {key: 'timelock', term: 'timelock', get explain() {return t().timelock;}},
  {key: 'delegate', term: 'delegate', get explain() {return t().delegate;}},
  // Governance meaning only; a cached-data "snapshot" elsewhere needs its own explanation.
  {key: 'vote-snapshot', term: 'snapshot', get explain() {return t().voteSnapshot;}},
  {key: 'vesting', term: 'vesting', get explain() {return t().vesting;}},
  {key: 'cliff', term: 'cliff', get explain() {return t().cliff;}},
  {key: 'beneficiary', term: 'beneficiary', get explain() {return t().beneficiary;}},
  {key: 'nft', term: 'NFT', get explain() {return t().nft;}},
  {key: 'mint', term: 'mint', get explain() {return t().mint;}},
  {key: 'soulbound', term: 'soulbound', get explain() {return t().soulbound;}},
  {key: 'tx', term: 'tx', get explain() {return t().tx;}},
  {key: 'event', term: 'event', get explain() {return t().event;}},
  {key: 'completed', term: 'Completed', get explain() {return t().completed;}},
  {key: 'creator', term: 'Creator', get explain() {return t().creator;}},
  {key: 'activation-window', get term() {return t().activationWindowTerm;}, get explain() {return t().activationWindow;}},
  {key: 'superseded', get term() {return t().supersededTerm;}, get explain() {return t().superseded;}},
] as const satisfies readonly GlossaryEntry[];

export type GlossaryKey = (typeof glossary)[number]['key'];

const byKey: ReadonlyMap<string, GlossaryEntry> = new Map(glossary.map(entry => [entry.key, entry]));

export function glossaryEntry(key: GlossaryKey): GlossaryEntry {
  const entry = byKey.get(key);
  if (!entry) throw new Error(`Unknown glossary key: ${key}`);
  return entry;
}
