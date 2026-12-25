import type vi from './phase4Workbench.vi';

const en: typeof vi = {
  tooLarge: 'The bundle is over the 1 MB limit.',
  title: 'Challenges and review results',
  eyebrow: 'DEMO · challenge and reputation from an event fixture',
  intro: "If someone thinks a reviewer got it wrong, they can challenge the decision with new evidence, and other reviewers look again. This page shows how that works with sample events from local tests, not Sepolia transactions. It doesn't connect a wallet or send transactions. Phase 4 is PARTIAL: 1 of 6 scenarios was accepted on the real test network, and the other five and advanced recovery were put off.",
  flowTitle: 'From provisional decision to settlement',
  flowProvisional: 'The reviewer gives a provisional decision; the allocation and collateral stay locked.',
  flowChallenge: 'A challenge comes with a bond and counter-evidence, inside the allowed window.',
  flowQuorum: 'Primary 2 of 3 → timeout → backup 2 of 3 → timeout → the fixed fallback.',
  flowSettlement: "Even if a quorum resolves early, settlement happens only after the challenge deadline, and only once. A winning challenge gets its bond back; a losing bond is credited to the reviewer. A subjective overturn isn't slashed; only a reviewer who doesn't act in time, as the contract defines it, is slashed: 10 out of 100.",
  timing: "Timing comes from the chain snapshot: you can challenge until the deadline passes, and finalize after it. Your device clock grants no permissions. This fixture doesn't verify the current deployment configuration, and the historical acceptance limits still apply.",
  sourceTitle: 'Source and evidence',
  otherBundle: 'Check another event bundle',
  check: 'Check bundle',
  source: 'Source',
  sourceLocal: 'Local Foundry EVM · no network provenance',
  sourceRpc: 'Events in the finalized RPC bundle provided',
  sourceChain: 'Source chain ID',
  eventCount: 'Events checked',
  consistencyNote: "A consistency check of the bundle doesn't prove RPC independence or the completeness of G1.",
  decisions: 'Decisions and counter-evidence',
  resolved: 'Resolved · not settled yet',
  overturned: "The decision was overturned; this doesn't imply that the reviewer cheated.",
  reputationTitle: 'Reputation you can rebuild',
  reputationNote: "These are historical statistics per address and deployment. They aren't a quality score, a real-world identity or protection against Sybil attacks. Only ReviewFinalized records a result, reward or slash; nothing is added again from credit claims.",
  prepareTitle: 'Prepare a challenge',
  prepareNote: 'View the calldata locally to review it. There is no deployment or fresh chain preflight yet, and nothing here signs or sends.',
  viewCalldata: 'View local calldata',
};

export default en;
