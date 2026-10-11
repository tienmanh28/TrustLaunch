// @vitest-environment happy-dom
import {beforeEach, describe, expect, it} from 'vitest';
import {readCachedProject, readCachedSnapshot, writeCachedProject, writeCachedSnapshot} from './readCache';
import type {OnchainSnapshot} from './types';
import type {RegistryProject} from './registryGateway';

const config = {chainId: 11155111 as const, mockUSDCAddress: `0x${'2'.repeat(40)}` as const,
  escrowAddress: `0x${'3'.repeat(40)}` as const, escrowDeploymentBlock: 100n};
const registry = {chainId: 11155111 as const, rpcUrl: undefined, registryAddress: `0x${'4'.repeat(40)}` as const,
  registryDeploymentBlock: 90n, mockUSDCAddress: config.mockUSDCAddress};
const snapshot = {blockNumber: 120n, blockTimestamp: 1000n, creator: `0x${'5'.repeat(40)}`,
  reviewer: `0x${'6'.repeat(40)}`, fundingToken: config.mockUSDCAddress,
  fundingGoal: 10n, fundingDeadline: 2000n, reviewPeriod: 10n, retryPeriod: 20n,
  projectState: 1, currentMilestoneId: 0n, totalContributed: 10n, totalReleaseCredited: 0n,
  creatorWithdrawable: 0n, totalCreatorWithdrawn: 0n, remainingRefundPool: 0n, totalRefunded: 0n,
  accountEthBalance: 0n, accountTokenBalance: 0n, accountAllowance: 0n, accountContribution: 0n,
  milestones: [{state: 1, allocation: 10n, submissionDeadline: 2000n, reviewDeadline: 0n,
    retryDeadline: 0n, evidenceURI: ''}]} as OnchainSnapshot;
const project = {projectId: `0x${'a'.repeat(64)}`, creator: `0x${'5'.repeat(40)}`,
  escrow: config.escrowAddress, snapshotBlock: 120n} as RegistryProject;

beforeEach(() => sessionStorage.clear());

describe('read-only session cache isolation', () => {
  it('round-trips bigint snapshots and keeps Project A/B cache keys separate', () => {
    writeCachedSnapshot(config, snapshot);
    expect(readCachedSnapshot(config)).toMatchObject({blockNumber: 120n, totalContributed: 10n});
    expect(readCachedSnapshot({...config, escrowAddress: `0x${'6'.repeat(40)}`})).toBeUndefined();
    expect(readCachedSnapshot({...config, chainId: 31337})).toBeUndefined();
  });
  it('keys Registry records by project ID and rejects a different project', () => {
    writeCachedProject(registry, project);
    expect(readCachedProject(registry, project.projectId)).toMatchObject({escrow: config.escrowAddress, snapshotBlock: 120n});
    expect(readCachedProject(registry, `0x${'b'.repeat(64)}`)).toBeUndefined();
  });
});

it('never restores wallet metrics from the project-global cache, including legacy entries', () => {
  const privateSnapshot = {...snapshot, account: `0x${'a'.repeat(40)}` as const,
    accountAllowance: 900n, accountTokenBalance: 700n, accountContribution: 10n, accountRefundClaimed: true};
  writeCachedSnapshot(config, privateSnapshot);
  const key = sessionStorage.key(0)!;
  // A previously serialized accountful snapshot must also be sanitized on read.
  sessionStorage.setItem(key, JSON.stringify(privateSnapshot, (_, item) => typeof item === 'bigint' ? {__bigint: item.toString()} : item));
  expect(readCachedSnapshot(config)).toMatchObject({account: undefined, accountAllowance: 0n,
    accountTokenBalance: 0n, accountContribution: 0n, accountRefundClaimed: false, totalContributed: 10n});
  writeCachedSnapshot(config, privateSnapshot);
  expect(sessionStorage.getItem(key)).not.toContain(privateSnapshot.account);
});
