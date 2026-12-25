import type {ReactNode} from 'react';
import type {Wrap} from '../../text';
import type vi from './footer.vi';

const en: typeof vi = {
  testnetNotice: (part: ReactNode) => <><strong>Test environment <span className="footer-network-name">{part}</span>:</strong> Tokens and transactions on this site are for testing only.</>,
  description: (part: ReactNode) => <>Transparent milestone-by-milestone fundraising with an escrow smart contract on {part}. Money is only paid out once the work has been reviewed and approved.</>,
  milestoneEscrow: 'Milestone escrow',
  openSource: 'Open source',
  explore: 'Explore',
  tryRound: 'Try a full round',
  tryBacking: 'Try backing a project',
  tryReviewing: 'Try reviewing a project',
  realProjects: 'Real projects on Sepolia',
  demoCampaigns: 'Demo campaigns',
  voting: 'Voting now',
  funding: 'Raising money now',
  demoActivity: 'Demo activity',
  forCreators: 'For creators',
  forFounders: 'For creators',
  tryCreating: 'Try creating a project',
  myProjects: 'My projects on Sepolia',
  newCampaign: 'Create a new campaign',
  founderPortal: 'Sample creator portal',
  dashboard: 'Personal dashboard',
  siteStatus: (link: Wrap, link2: Wrap) => <>This site only runs simulations and shows Sepolia data. It doesn't send transactions · Test tokens have no real value · The contracts haven't been independently audited · MetaMask has shown a warning for this domain and the cause isn't known yet (PROD-REPUTATION-001 OPEN). You don't need a wallet to view the site. {link('About')} · {link2('Technical docs')}</>,
  copyright: '© 2026 TrustLaunch Protocol. A Web3 Portfolio architecture prototype.',
};

export default en;
