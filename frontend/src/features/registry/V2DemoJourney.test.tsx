import {readFileSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect, it} from 'vitest';
import {decodeSnapshot, type HistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import {V2DemoJourney} from './V2DemoJourney';
import journey from './v2DemoJourney.json';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const evidence = JSON.parse(read('../../../../docs/evidence/v2-deploy-20261223/owner-steps-onchain.json'));
const snapshot = decodeSnapshot(read('../../../public/historical/sepolia-v2.json')) as HistoricalSnapshot;

it('lists exactly the twelve owner steps that were read back from the chain, in order', () => {
  expect(journey.projectId).toBe(evidence.projectId);
  expect(journey.checkedAtBlock).toBe(evidence.finalizedBlock);
  expect(journey.steps.slice(3).map(({who, tx, block}) => ({wallet: who === 'helper' ? 'deployer' : who, tx, block})))
    .toEqual(evidence.steps.map(({wallet, tx, block}: {wallet: string; tx: string; block: number}) => ({wallet, tx, block})));
});
it('starts with the creation, the review budget and the contribution found on chain', () => {
  const event = (name: string) => snapshot.activity.find(row => row.event_name === name)!;
  const [created, budget, funded] = journey.steps;
  expect([created.tx, created.block]).toEqual([event('ProjectCreated').tx_hash, event('ProjectCreated').block_number]);
  expect([funded.tx, funded.block]).toEqual([event('ContributionReceived').tx_hash, event('ContributionReceived').block_number]);
  expect(JSON.stringify(evidence)).toContain(budget.tx);
  expect(snapshot.projects[0].state.projectState).toBe(3);
});
it('links every transaction to Etherscan and says what the demo does not prove', () => {
  const html = renderToStaticMarkup(<V2DemoJourney/>);
  for (const {tx} of journey.steps) expect(html).toContain(`https://sepolia.etherscan.io/tx/${tx}`);
  expect(new Set(journey.steps.map(step => step.tx)).size).toBe(15);
  for (const text of ['dữ liệu lưu', 'chưa được audit', 'cùng một người']) expect(html).toContain(text);
});
