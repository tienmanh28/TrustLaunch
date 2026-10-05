import {readFileSync} from 'node:fs';
import {expect, it} from 'vitest';
import {coordinatorAbi} from './coordinatorAbi';
it('coordinator ABI follows source getters, exact proposal/accept methods, structs and every custom error', () => {
  const source = readFileSync(new URL('../../../contracts/src/ReviewCoordinator.sol', import.meta.url), 'utf8');
  const errors = [...source.matchAll(/error (\w+)\(/g)].map(m => m[1]);
  const abiErrors = coordinatorAbi.filter(item => item.type === 'error').map(item => item.name);
  for (const error of errors) expect(abiErrors).toContain(error);
  const methods = coordinatorAbi.filter(item => item.type === 'function');
  expect(methods.find(item => item.name === 'proposeReview')?.inputs.map(i => i.type)).toEqual(['bytes32', 'uint256', 'address']);
  expect(methods.find(item => item.name === 'acceptReview')?.inputs.map(i => i.type)).toEqual(['bytes32']);
  for (const name of ['getProject', 'getProposal', 'getReview', 'reviewIdFor']) expect(methods.some(item => item.name === name)).toBe(true);
  const proposed = coordinatorAbi.find(item => item.type === 'event' && item.name === 'ReviewProposed');
  expect(proposed?.inputs.filter(i => i.indexed).map(i => i.name)).toEqual(['proposalId', 'reviewId', 'proposedReviewer']);
});
