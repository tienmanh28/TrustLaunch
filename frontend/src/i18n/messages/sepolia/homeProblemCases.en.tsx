import type {ReactNode} from 'react';
import type vi from './homeProblemCases.vi';

const en: typeof vi = {
  eyebrow: '01 · THE REAL-WORLD PROBLEM',
  title: 'When promises run ahead of progress',
  intro: 'In Web3 fundraising, money can change hands very quickly. But who checks that the work was really done? The cases below show why that question matters.',
  source: (publisher: ReactNode, evidenceDate: ReactNode) => <>Source: {publisher}<small>{evidenceDate}</small></>,
  citedSummary: 'Summary with cited sources',
  viewSources: 'View sources',
  legalNote: "The two NFT cases are summarized from DOJ allegations and aren't presented as convictions.",
  bridgeEyebrow: 'FROM PROMISE TO EVIDENCE',
  bridgeTitle: 'Funding should go with progress that can be checked.',
  bridgeBody: 'These stories point to a shared need: hold money back stage by stage, see the evidence and check the result before the next step.',
};

export default en;
