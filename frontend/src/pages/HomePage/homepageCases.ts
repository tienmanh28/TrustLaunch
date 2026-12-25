import {messages} from '../../i18n';

const t = () => messages('sepolia').homepageCases;
// Historical case narratives; sources and access checks live in evidenceSources.ts.
// These summaries do not assert current court outcomes.
export type HomepageCase = {
  id: string;
  primarySourceId: string;
  promise: string;
  claimIds: readonly string[];
  name: string;
  category: string;
  context: string;
  title: string;
  story: string;
  lesson: string;
  evidenceSummary: string;
  legalContext: string;
};
export const homepageCases = [
  {
    id: 'evolved-apes', primarySourceId: 'evolved-decrypt', get promise() {return t().evolvedPromise;}, claimIds: ['game-promise', 'alleged-abandonment'], name: 'Evolved Apes', category: 'NFT · Game', get context() {return t().evolvedContext;},
    get title() {return t().evolvedTitle;},
    get story() {return t().evolvedStory;},
    get lesson() {return t().evolvedLesson;},
    get evidenceSummary() {return t().evolvedEvidence;},
    get legalContext() {return t().evolvedLegal;},
  },
  {
    id: 'baller-ape-club', primarySourceId: 'baller-vnexpress', get promise() {return t().ballerPromise;}, claimIds: ['alleged-project-closure', 'alleged-2-6m'], name: 'Baller Ape Club', get category() {return t().ballerCategory;}, get context() {return t().ballerContext;},
    get title() {return t().ballerTitle;},
    get story() {return t().ballerStory;},
    get lesson() {return t().ballerLesson;},
    get evidenceSummary() {return t().ballerEvidence;},
    get legalContext() {return t().ballerLegal;},
  },
  {
    id: 'anubisdao', primarySourceId: 'anubis-decrypt', get promise() {return t().anubisPromise;}, claimIds: ['near-60m', 'liquidity-20h'], name: 'AnubisDAO', get category() {return t().anubisCategory;}, get context() {return t().anubisContext;},
    get title() {return t().anubisTitle;},
    get story() {return t().anubisStory;},
    get lesson() {return t().anubisLesson;},
    get evidenceSummary() {return t().anubisEvidence;},
    get legalContext() {return t().anubisLegal;},
  },
] as const satisfies readonly HomepageCase[];
