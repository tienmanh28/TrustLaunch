import type {OnchainConfig, RegistryConfig} from './config';
import type {RegistryProject} from './registryGateway';
import type {OnchainSnapshot} from './types';
import {isAddress, isHex} from 'viem';

const version = 'v1';
// An escrow-global display hint must never restore another wallet's metrics.
const publicSnapshot = (value: OnchainSnapshot): OnchainSnapshot => ({...value,
  account: undefined, accountEthBalance: 0n, accountTokenBalance: 0n,
  accountAllowance: 0n, accountContribution: 0n, accountRefundClaimed: false});
const encode = (value: unknown) => JSON.stringify(value, (_, item) =>
  typeof item === 'bigint' ? {__bigint: item.toString()} : item);
const decode = (value: string) => JSON.parse(value, (_, item) =>
  item && typeof item === 'object' && Object.keys(item).length === 1 && typeof item.__bigint === 'string'
    ? BigInt(item.__bigint) : item);
const snapshotKey = (config: OnchainConfig) =>
  `trustlaunch:${version}:snapshot:${config.chainId}:${config.mockUSDCAddress.toLowerCase()}:${config.escrowAddress.toLowerCase()}:${config.escrowDeploymentBlock}`;
const projectKey = (config: RegistryConfig, projectId: string) =>
  `trustlaunch:${version}:project:${config.chainId}:${config.registryAddress.toLowerCase()}:${projectId.toLowerCase()}`;

// These session entries are only display hints. Callers must fresh-read chain
// and verify the wallet before enabling any transaction action.
export function readCachedSnapshot(config: OnchainConfig | null | undefined): OnchainSnapshot | undefined {
  if (!config || config.chainId !== 11155111 || typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(snapshotKey(config));
    if (!raw) return;
    const value = decode(raw) as OnchainSnapshot;
    const bigintFields = ['blockNumber', 'blockTimestamp', 'fundingGoal', 'fundingDeadline', 'reviewPeriod',
      'retryPeriod', 'currentMilestoneId', 'totalContributed', 'totalReleaseCredited', 'creatorWithdrawable',
      'totalCreatorWithdrawn', 'remainingRefundPool', 'totalRefunded', 'accountEthBalance',
      'accountTokenBalance', 'accountAllowance', 'accountContribution'] as const;
    if (!bigintFields.every(field => typeof value[field] === 'bigint')
      || !isAddress(value.creator) || !isAddress(value.reviewer) || !isAddress(value.fundingToken)
      || value.fundingToken.toLowerCase() !== config.mockUSDCAddress.toLowerCase()
      || (value.enrollmentRegistry != null && !isAddress(value.enrollmentRegistry))
      || (value.activationDeadline != null && typeof value.activationDeadline !== 'bigint')
      || !Number.isInteger(value.projectState) || !Array.isArray(value.milestones)
      || !value.milestones.every(item => typeof item.allocation === 'bigint'
        && typeof item.submissionDeadline === 'bigint' && typeof item.reviewDeadline === 'bigint'
        && typeof item.retryDeadline === 'bigint' && Number.isInteger(item.state)
        && typeof item.evidenceURI === 'string')) return;
    return publicSnapshot(value);
  } catch { return; }
}

export function writeCachedSnapshot(config: OnchainConfig, snapshot: OnchainSnapshot): void {
  if (config.chainId !== 11155111 || typeof sessionStorage === 'undefined') return;
  try { sessionStorage.setItem(snapshotKey(config), encode(publicSnapshot(snapshot))); } catch { /* storage may be disabled */ }
}

export function readCachedProject(config: RegistryConfig | null, projectId: string | undefined): RegistryProject | undefined {
  if (!config || config.chainId !== 11155111 || !projectId || typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(projectKey(config, projectId));
    if (!raw) return;
    const value = decode(raw) as RegistryProject;
    if (value.projectId?.toLowerCase() !== projectId.toLowerCase()
      || !isHex(value.projectId) || typeof value.snapshotBlock !== 'bigint'
      || !isAddress(value.escrow) || !isAddress(value.creator)) return;
    return value;
  } catch { return; }
}

export function writeCachedProject(config: RegistryConfig, project: RegistryProject): void {
  if (config.chainId !== 11155111 || typeof sessionStorage === 'undefined') return;
  try { sessionStorage.setItem(projectKey(config, project.projectId), encode(project)); } catch { /* storage may be disabled */ }
}
