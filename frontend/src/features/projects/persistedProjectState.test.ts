import {expect, it} from 'vitest';
import {MOCK_PROJECTS} from '../../mocks/projects';
import {MOCK_USER_VOTES, MOCK_USER_REFUNDS} from '../../mocks/user';
import {MOCK_GLOBAL_ACTIVITIES} from '../../mocks/activity';
import {isPersistedProjects, isPersistedVotes, isPersistedRefunds, isPersistedActivities} from './persistedProjectState';
import {isPersistedWallet} from '../wallet/WalletContext';

it('accepts complete existing schemas, empty arrays, and preserves numeric values', () => {
  expect(isPersistedProjects(structuredClone(MOCK_PROJECTS))).toBe(true);
  expect(isPersistedVotes(MOCK_USER_VOTES)).toBe(true);
  expect(isPersistedRefunds(MOCK_USER_REFUNDS)).toBe(true);
  expect(isPersistedActivities(MOCK_GLOBAL_ACTIVITIES)).toBe(true);
  for (const guard of [isPersistedProjects, isPersistedVotes, isPersistedRefunds, isPersistedActivities]) expect(guard([])).toBe(true);
  const p = structuredClone(MOCK_PROJECTS); p[0].daysRemaining = -1; p[0].fundingGoalUSDC = 1000.000001;
  const before = JSON.stringify(p); expect(isPersistedProjects(p)).toBe(true); expect(JSON.stringify(p)).toBe(before);
});
it.each([null, {}, [null], [1], [{}], true, '[]', 3])('rejects wrong dataset shape %j', value => {
  for (const guard of [isPersistedProjects, isPersistedVotes, isPersistedRefunds, isPersistedActivities]) expect(guard(value)).toBe(false);
});
const nestedChanges: [string, (p: any) => void][] = [
  ['milestones null', p => p.milestones = null], ['nested scalar', p => p.milestones = [3]],
  ['missing amount', p => delete p.milestones[0].amountUSDC],
  ['proof null', p => p.milestones[0].proof = null],
  ['deliverable null', p => p.milestones[0].proof.deliverables = [null]],
  ['deliverable url number', p => p.milestones[0].proof.deliverables[0].url = 1],
  ['voting string', p => p.milestones[0].voting.votesFor = '1'],
  ['unknown user choice', p => p.milestones[0].voting.userVoted = 'MAYBE'],
  ['unknown milestone', p => p.milestones[0].status = 'FUTURE'],
  ['document type', p => p.documents[0].type = 'OTHER'],
  ['missing actor', p => delete p.activities[0].actorAddress],
  ['unknown activity', p => p.activities[0].type = 'UNKNOWN'],
  ['unknown category', p => p.category = 'OTHER'],
  ['nonfinite', p => p.fundingGoalUSDC = Infinity],
  ['optional null', p => p.githubUrl = null],
  ['nested future', p => p.milestones[0].proof.futureVersion = 2],
  ['future field', p => p.futureVersion = 2],
];
it.each(nestedChanges)('rejects the whole project dataset: %s', (_name, change) => {
  const data = structuredClone(MOCK_PROJECTS); change(data[0]); const before = JSON.stringify(data);
  expect(isPersistedProjects(data)).toBe(false); expect(JSON.stringify(data)).toBe(before);
});
it('rejects unsupported and optional-null vote/refund/activity fields', () => {
  expect(isPersistedVotes([{...MOCK_USER_VOTES[0], choice: 'MAYBE'}])).toBe(false);
  expect(isPersistedVotes([{...MOCK_USER_VOTES[0], votingWeightUSDC: '1'}])).toBe(false);
  expect(isPersistedRefunds([{...MOCK_USER_REFUNDS[0], claimTxHash: null}])).toBe(false);
  expect(isPersistedRefunds([{...MOCK_USER_REFUNDS[0], status: 'OTHER'}])).toBe(false);
  expect(isPersistedActivities([{...MOCK_GLOBAL_ACTIVITIES[0], projectId: null}])).toBe(false);
  expect(isPersistedActivities([{...MOCK_GLOBAL_ACTIVITIES[0], amountUSDC: NaN}])).toBe(false);
  expect(isPersistedProjects({version: 2, projects: MOCK_PROJECTS})).toBe(false);
  expect(isPersistedProjects(JSON.parse('[{"__proto__":{}}]'))).toBe(false);
});
it('validates the mock wallet without introducing blockchain address or amount rules', () => {
  const wallet = {isConnected: true, address: 'mock address', network: 'Custom', isCorrectNetwork: false,
    balanceUSDC: 0.000001, balanceETH: 0.45};
  expect(isPersistedWallet(wallet)).toBe(true);
  for (const v of [null, [], {}, {...wallet, isConnected: 'true'}, {...wallet, balanceUSDC: Infinity},
    {...wallet, future: 1}, {...wallet, address: null}]) expect(isPersistedWallet(v)).toBe(false);
});
