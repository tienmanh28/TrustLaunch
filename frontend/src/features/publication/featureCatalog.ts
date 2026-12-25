import type {LucideIcon} from 'lucide-react';
import {BadgeCheck, BookOpenText, Database, FileCode2, Fingerprint, FlaskConical, Gavel, GitBranch, HandHeart, Hash, History, Home, Hourglass, Info, Landmark, LayoutDashboard, LayoutGrid, LineChart, Pickaxe, Rocket, Route, Scale, SearchCheck, ShieldCheck, Vote} from 'lucide-react';
import {messages} from '../../i18n';

const t = () => messages('core').featureCatalog;

/**
 * Classification shown on every feature. On this website nothing is LIVE ON-CHAIN:
 * on-chain writes exist only in the local Full DApp under Owner signing.
 */
export type FeatureKind = 'LIVE ON-CHAIN' | 'SEPOLIA READ-ONLY' | 'DEMO / SIMULATION' | 'RESTRICTED';
/** The six entries of the main menu. Everything else is a tab or a card inside one of them. */
export type SectionId = 'home' | 'try' | 'sepolia' | 'lab' | 'about' | 'docs';
export type FeatureGroup = 'try' | 'sepolia' | 'lab' | 'learn';
export type PublishedFeature = {
  id: string; title: string; kind?: FeatureKind; description: string; href: string; group: FeatureGroup; icon: LucideIcon;
  /** Short tab label inside its menu section. Tools with a parent are listed inside that page instead. */
  nav: string; parent?: string;
  /** Extra path prefixes that keep the tab active (detail pages). */
  match?: readonly string[];
};

export const featureGroups: readonly {group: FeatureGroup; title: string; summary: string}[] = [
  {group: 'try', get title() {return t().groupTryTitle;}, get summary() {return t().groupTrySummary;}},
  {group: 'sepolia', get title() {return t().groupSepoliaTitle;}, get summary() {return t().groupSepoliaSummary;}},
  {group: 'lab', get title() {return t().lab;}, get summary() {return t().groupLabSummary;}},
  {group: 'learn', get title() {return t().groupAboutTitle;}, get summary() {return t().groupAboutSummary;}},
];

// Discovery contains public locations and product copy only, never internal
// endpoints, private deployment tools, signing authority or source paths.
export const publishedFeatures: readonly PublishedFeature[] = [
  // One beginner flow per role, all on the same simulated project. They replaced the older browser-only demo.
  {id: 'try-creator', get nav() {return t().tryCreatorNav;}, get title() {return t().tryCreatorTitle;}, kind: 'DEMO / SIMULATION', group: 'try', icon: Rocket, href: '/bat-dau/tao-du-an', get description() {return t().tryCreatorDescription;}},
  {id: 'try-contributor', get nav() {return t().tryContributorNav;}, get title() {return t().tryContributorTitle;}, kind: 'DEMO / SIMULATION', group: 'try', icon: HandHeart, href: '/bat-dau/gop-von', get description() {return t().tryContributorDescription;}},
  {id: 'try-reviewer', get nav() {return t().tryReviewerNav;}, get title() {return t().tryReviewerTitle;}, kind: 'DEMO / SIMULATION', group: 'try', icon: SearchCheck, href: '/bat-dau/tham-dinh', get description() {return t().tryReviewerDescription;}},
  {id: 'phase4', get nav() {return t().challenge;}, get title() {return t().challenge;}, kind: 'DEMO / SIMULATION', group: 'try', icon: Gavel, href: '/challenges', get description() {return t().challengeDescription;}},
  {id: 'vesting', get nav() {return t().vestingNav;}, get title() {return t().vestingTitle;}, kind: 'DEMO / SIMULATION', group: 'try', icon: Hourglass, href: '/vesting', get description() {return t().vestingDescription;}},
  {id: 'governance', get nav() {return t().governance;}, get title() {return t().governance;}, kind: 'DEMO / SIMULATION', group: 'try', icon: Vote, href: '/governance', match: ['/governance/'], get description() {return t().governanceDescription;}},

  {id: 'registry', get nav() {return t().projectsNav;}, get title() {return t().projectsTitle;}, kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: Database, href: '/sepolia/projects', match: ['/sepolia/projects/', '/sepolia/evidence'], get description() {return t().projectsDescription;}},
  {id: 'creator', get nav() {return t().dashboardNav;}, get title() {return t().dashboardTitle;}, kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: LayoutDashboard, href: '/sepolia/dashboard', get description() {return t().dashboardDescription;}},
  {id: 'reviewer', get nav() {return t().reviewerNav;}, get title() {return t().reviewerTitle;}, kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: ShieldCheck, href: '/sepolia/reviewer', get description() {return t().reviewerDescription;}},
  {id: 'credential', get nav() {return t().credentialNav;}, get title() {return t().credentialTitle;}, kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: BadgeCheck, href: '/credentials', get description() {return t().credentialDescription;}},
  {id: 'escrow', get nav() {return t().escrowNav;}, get title() {return t().escrowTitle;}, kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: Landmark, href: '/sepolia', get description() {return t().escrowDescription;}},
  {id: 'journey', get nav() {return t().journeyNav;}, get title() {return t().journeyTitle;}, kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: Route, href: '/demo/journey', get description() {return t().journeyDescription;}},
  {id: 'phase5', get nav() {return t().governanceEvidenceNav;}, get title() {return t().governanceEvidenceTitle;}, kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: History, href: '/phase5', get description() {return t().governanceEvidenceDescription;}},

  {id: 'hash', get nav() {return t().hashNav;}, get title() {return t().hashTitle;}, kind: 'DEMO / SIMULATION', group: 'lab', icon: FlaskConical, href: '/lab', get description() {return t().hashDescription;}},
  {id: 'hash-tool', get nav() {return t().hashTabNav;}, parent: 'hash', title: 'Hash Lab', kind: 'DEMO / SIMULATION', group: 'lab', icon: Hash, href: '/lab?tool=hash', description: 'Hash Commitment Lab.'},
  {id: 'merkle', get nav() {return t().merkleNav;}, parent: 'hash', title: 'Merkle Tree Lab', kind: 'DEMO / SIMULATION', group: 'lab', icon: GitBranch, href: '/lab?tool=merkle', get description() {return t().merkleDescription;}},
  {id: 'signature', get nav() {return t().signatureNav;}, parent: 'hash', title: 'Signature / EIP-712 Lab', kind: 'DEMO / SIMULATION', group: 'lab', icon: Fingerprint, href: '/lab?tool=signature', get description() {return t().signatureDescription;}},
  {id: 'evm', get nav() {return t().transactionNav;}, parent: 'hash', title: 'EVM Transaction Lab', kind: 'DEMO / SIMULATION', group: 'lab', icon: FileCode2, href: '/lab?tool=evm', get description() {return t().transactionDescription;}},
  {id: 'pow', get nav() {return t().powNav;}, parent: 'hash', title: 'PoW Simulation', kind: 'DEMO / SIMULATION', group: 'lab', icon: Pickaxe, href: '/lab?tool=pow', get description() {return t().powDescription;}},
  {id: 'pos', get nav() {return t().posNav;}, parent: 'hash', title: 'PoS Simulation', kind: 'DEMO / SIMULATION', group: 'lab', icon: Scale, href: '/lab?tool=pos', get description() {return t().posDescription;}},
  {id: 'research', get nav() {return t().research;}, get title() {return t().research;}, kind: 'DEMO / SIMULATION', group: 'lab', icon: LineChart, href: '/research', match: ['/research/'], get description() {return t().researchDescription;}},

  {id: 'about', get nav() {return t().about;}, get title() {return t().aboutTitle;}, group: 'learn', icon: Info, href: '/about', get description() {return t().aboutDescription;}},
  {id: 'docs', get nav() {return t().docs;}, get title() {return t().docsTitle;}, group: 'learn', icon: BookOpenText, href: '/docs', get description() {return t().docsDescription;}},
];

/** Discovery cards: one per feature (lab sub-tools are listed inside the Lab page). */
export const discoveryFeatures = publishedFeatures.filter(f => !f.parent);

/** The main menu. Each section opens its first page; its other pages are tabs there, so nothing is more than two clicks away. */
export const siteSections: readonly {id: SectionId; nav: string; href: string; icon: LucideIcon}[] = [
  {id: 'home', get nav() {return t().home;}, href: '/', icon: Home},
  {id: 'try', get nav() {return t().tryIt;}, href: '/dung-thu', icon: Rocket},
  {id: 'sepolia', get nav() {return t().sepolia;}, href: '/sepolia/projects', icon: Database},
  {id: 'lab', get nav() {return t().lab;}, href: '/lab', icon: FlaskConical},
  {id: 'about', get nav() {return t().about;}, href: '/about', icon: Info},
  {id: 'docs', get nav() {return t().docs;}, href: '/docs', icon: BookOpenText},
];

export type SectionTab = {id: string; nav: string; href: string; icon: LucideIcon; match?: readonly string[]};
const groupTabs = (group: FeatureGroup) => publishedFeatures.filter(f => f.group === group && !f.parent);
/** Pages of a section, in tab order. A section with a single page has no tabs. */
export const sectionTabs: Record<SectionId, readonly SectionTab[]> = {
  home: [], docs: [],
  try: [{id: 'try', get nav() {return t().allTrials;}, href: '/dung-thu', icon: LayoutGrid}, ...groupTabs('try')],
  sepolia: groupTabs('sepolia'), lab: groupTabs('lab'),
  about: [publishedFeatures.find(f => f.id === 'about')!, {id: 'features', get nav() {return t().allFeatures;}, href: '/features', icon: LayoutGrid}],
};

/** Menu section that a path belongs to; undefined for the not-found page. */
export function sectionOf(pathname: string): SectionId | undefined {
  if (pathname === '/' || pathname === '/docs') return pathname === '/' ? 'home' : 'docs';
  if (pathname.startsWith('/bat-dau/')) return 'try';
  if (pathname.startsWith('/sepolia/')) return 'sepolia';
  return siteSections.find(section => sectionTabs[section.id].some(tab => isFeatureActive(tab, pathname, '')))?.id;
}

/** Visible capabilities that this website deliberately does not provide. */
export const restrictedCapabilities: readonly {title: string; detail: string}[] = [
  {get title() {return t().restrictedCreateTitle;}, get detail() {return t().restrictedCreateDetail;}},
  {get title() {return t().restrictedMoneyTitle;}, get detail() {return t().restrictedMoneyDetail;}},
  {get title() {return t().restrictedReviewTitle;}, get detail() {return t().restrictedReviewDetail;}},
  {title: 'Mint CredentialNFT', get detail() {return t().restrictedCredentialDetail;}},
  {get title() {return t().restrictedVoteTitle;}, get detail() {return t().restrictedVoteDetail;}},
  {get title() {return t().restrictedToolsTitle;}, get detail() {return t().restrictedToolsDetail;}},
];

export function isFeatureActive(feature: {href: string; match?: readonly string[]; parent?: string}, pathname: string, search: string) {
  const [path, query] = feature.href.split('?');
  if (path === '/lab' && pathname === '/lab') {
    const tool = new URLSearchParams(search).get('tool') ?? 'hash';
    if (!feature.parent) return true;
    return new URLSearchParams(query ?? '').get('tool') === tool;
  }
  return pathname === path || (feature.match ?? []).some(prefix => prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix);
}
