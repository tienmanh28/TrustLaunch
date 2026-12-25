import {messages} from '../../i18n';

const t = () => messages('sepolia').projectDisplayMetadata;
/** Presentation-only aliases for canonical Sepolia demo fixtures.
 * Never feed these values into metadata hashing, evidence, or transactions.
 */
const fixtureDisplay: Readonly<Record<string, {
  displayTitle: string;
  displayDescription: string;
  technicalFixtureLabel: string;
}>> = Object.freeze({
  '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38': {
    get displayTitle() {return t().researchTitle;},
    get displayDescription() {return t().researchDescription;},
    technicalFixtureLabel: 'D2',
  },
  '0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840': {
    get displayTitle() {return t().communityTitle;},
    get displayDescription() {return t().communityDescription;},
    technicalFixtureLabel: 'D2-M',
  },
  '0x9db2e7f89aab7a2f43534c1b2685fc4ac3888231c2ce987cfd8d3c1c27326a96': {
    get displayTitle() {return t().v2DemoTitle;},
    get displayDescription() {return t().v2DemoDescription;},
    technicalFixtureLabel: 'v2 demo',
  },
});

type ProjectDisplayMetadata = {
  displayTitle?: string;
  displayDescription?: string;
  technicalFixtureLabel?: string;
};
export function getProjectDisplayMetadata(projectId: string, metadata: {title: string; description?: string}): ProjectDisplayMetadata & {displayTitle: string};
export function getProjectDisplayMetadata(projectId: string, metadata?: {title?: string; description?: string}): ProjectDisplayMetadata;
export function getProjectDisplayMetadata(projectId: string, metadata: {title?: string; description?: string} = {}): ProjectDisplayMetadata {
  const key = projectId.toLowerCase();
  const fixture = Object.hasOwn(fixtureDisplay, key) ? fixtureDisplay[key] : undefined;
  return fixture ? {...fixture} : {displayTitle: metadata.title, displayDescription: metadata.description};
}
