import type {ReactNode} from 'react';
import {plural} from '../../text';
import type vi from './researchPages.vi';

const en: typeof vi = {
  eyebrow: 'RESEARCH LIBRARY · NO WALLET NEEDED',
  title: 'Business research',
  intro: 'Understand what problem a company solves, where its money comes from, and why a business that raises funds successfully can still fail.',
  scopeTitle: 'Real companies and demo projects are two separate things.',
  scopeText: 'The mock/mUSDC amounts used for practice are not real business money. The companies studied here are not presented as TrustLaunch users.',
  searchPlaceholder: 'Name, industry or topic...',
  searchLabel: 'Search companies or models',
  allIndustries: 'All industries',
  industryLabel: 'Filter by industry',
  resultCount: (count: ReactNode) => <>{count} {plural(count,'case study','case studies')} · Data partly verified</>,
  kpiSource: 'See the KPI source →',
  verifiedPeriod: (verifiedPeriod: ReactNode) => <>Period verified in this library: {verifiedPeriod}</>,
  readCase: 'Read the model and check the sources →',
  noResults: 'No matching results. Try another keyword or industry.',
  practiceTitle: 'Practice with 6 demo projects',
  practiceText: 'Analyze the business hypothesis of each demo. No real company figures are attributed to them.',
  notFound: 'Study not found',
  backToLibrary: 'Back to the library',
  backToResearch: '← Business research',
  realCompany: (industry: ReactNode) => <>REAL COMPANY · {industry}</>,
  partlyVerified: 'Data partly verified',
  historicalNote: (coverage: ReactNode) => <>{coverage} Historical figures are not presented as current results.</>,
  navLabel: 'Study sections',
  navMetrics: 'Data table',
  navSources: 'Sources and calculation methods',
  metricsTitle: 'Figures and how they are calculated',
  metricsText: 'KPIs with a source are kept separate from the educational analysis. Unknown figures are not replaced with 0.',
  fundingTitle: 'Funding announcements',
  stageCommitment: 'Commitment',
  stageClosed: 'Funding round closed',
  stageAnnouncement: 'Announcement',
  cashReceived: (cashReceived: ReactNode) => <>Cash actually received: {cashReceived}</>,
  cashNotVerified: 'Not verified',
  demoLinkTitle: 'Connect the concepts to the demos',
  demoLinkText: (name: ReactNode) => <>Only the lessons carry over; KPIs from {name} are not used as demo results.</>,
};

export default en;
