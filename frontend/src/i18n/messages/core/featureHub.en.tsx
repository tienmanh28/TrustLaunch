import type {ReactNode} from 'react';
import type vi from './featureHub.vi';

const en: typeof vi = {
  kindDemo: "A simulation in your browser. Demo MockUSDC isn't a real token, and a Demo balance isn't an on-chain balance.",
  kindReadOnly: 'Reads real data from the Sepolia testnet, or a historical snapshot labelled with its block/date.',
  kindLive: 'Not available on this website. Real transactions only run in the local Full DApp, when the Owner signs them.',
  kindRestricted: 'Part of the system but locked on the public website (see the list below).',
  learn: 'LEARN',
  open: (title: ReactNode) => <>Open {title}</>,
  tryIt: 'Try it',
  tryItIntro: 'Everything here is a simulation in your browser. No wallet needed, and no real transactions or tokens.',
  kindsLabel: 'Feature types',
  limitsLabel: 'Publication limits',
  limitsTitle: "RESTRICTED: what this website doesn't open",
  limitsStatus: "According to the acceptance records: Phase 3 original scope PARTIAL (G1/G7 BLOCKED), Phase 4 PARTIAL. Phase 4 LIVE scenarios that are still deferred must not be turned into PASS. The smart contracts have not been independently audited. PROD-REPUTATION-001 OPEN: we haven't verified that the MetaMask warning for this domain is resolved. Connecting a wallet is always optional, and you don't need one to view any page.",
  limitsRpc: "When the RPC doesn't respond, a data page shows an error or labels a historical snapshot. It never replaces on-chain figures with Demo data.",
  readMore: 'Read about the architecture, security and limits',
  eyebrow: 'TRUSTLAUNCH · MILESTONE FUNDRAISING',
  title: 'Explore and try the features',
  intro: "TrustLaunch holds funds in a vault (an escrow smart contract) and opens them one part at a time, only when a reviewer approves the evidence. If a project fails, backers get back the part that hasn't been paid out.",
  tryRound: 'Try a full round, no wallet needed ',
  about: 'About TrustLaunch',
  viewSepolia: 'View Sepolia data',
};

export default en;
