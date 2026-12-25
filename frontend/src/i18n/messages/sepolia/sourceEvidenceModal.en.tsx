import type {ReactNode} from 'react';
import type {Value} from '../../text';
import type vi from './sourceEvidenceModal.vi';

const en: typeof vi = {
  readWhenChecked: 'Read when checked',
  restricted: 'Access restricted',
  notVerified: 'Access not verified',
  noMethod: "There's no information on how this source was checked.",
  titleFor: (name: Value) => `Sources: ${name}`,
  title: 'Sources',
  description: 'Evidence Hub · Story, reading and reference documents',
  newTab: (publisher: ReactNode) => <>{publisher} · Opens in a new tab</>,
  noArticle: 'No suitable, verified article yet.',
  readOriginal: 'Read the original article',
  fromPromise: 'From promise to evidence',
  whatPromised: 'What was promised?',
  whatRecorded: 'What do the sources record?',
  whyVerify: 'Why does progress need to be verified?',
  lesson: (lesson: ReactNode) => <>{lesson} This is the need TrustLaunch aims at; paying out by milestone doesn't guarantee that a project succeeds.</>,
  legalScope: 'Legal scope',
  mainReading: 'Main article',
  noArticleHint: 'No suitable, verified article yet. You can still read the summary with cited sources and check the documents below.',
  supporting: 'Supporting sources',
  externalNote: "External sources may change, require a login or restrict access by region and browser. TrustLaunch doesn't guarantee that every URL will always open. If the article is blocked, try a supporting source or continue with the cited summary here.",
};

export default en;
