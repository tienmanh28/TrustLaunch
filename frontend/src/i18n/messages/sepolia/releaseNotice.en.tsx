import type {ReactNode} from 'react';
import type {Wrap} from '../../text';
import type vi from './releaseNotice.vi';

const en: typeof vi = {
  issueDetails: (id: ReactNode) => <>Details of issue {id}</>,
  versionLabel: 'Contract version',
  v1Replaced: 'v1 · superseded',
  oldReplaced: 'Old version · superseded',
  replacedNote: (term: Wrap) => <>This is {term('a superseded version')}: don't create new projects or put in more money here. Backers can still claim refunds once a project opens them, and project creators can still withdraw approved amounts.</>,
  reason: 'Why it was replaced:',
  knownIssues: 'Known issues in v1',
  chooseVersion: 'Choose the contract version',
  v2: 'Version v2',
  v1: 'Version v1 (superseded)',
};

export default en;
