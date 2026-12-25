import {getAddress, type Address} from 'viem';
import {configuredChainId, readReviewerConfig, REMEDIATED_STACK, SEPOLIA_CHAIN_ID, type ReviewerConfig} from './config';
import {chainDeployments, v2Deployment, type Release} from './deployments';
import {messages} from '../i18n';

const t = () => messages('core').releases;

/** 'legacy' = Registry before Phase 3 or the standalone Phase 1 escrow; 'local' = addresses from the dev environment. */
export type ReleaseName = Release | 'legacy' | 'local';
export interface ReleaseInfo {
  release: ReleaseName;
  /** True once the chain index marks v2 as current: no new project or contribution on this deployment. */
  superseded: boolean;
  /** TrustLaunch's own Registry and Coordinator of this release, the only pair F8 accepts. */
  registry?: Address;
  coordinator?: Address;
}

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function releaseInfo(config: {chainId: number; registryAddress?: Address}): ReleaseInfo {
  const v2 = v2Deployment(config.chainId);
  if (v2 && same(config.registryAddress, v2.registry)) return {release: 'v2', superseded: false, registry: v2.registry, coordinator: v2.coordinator};
  // Anything on a chain whose current release is v2 but which is not v2 itself is superseded, known or not.
  const superseded = chainDeployments(config.chainId)?.current === 'v2';
  if (config.chainId === SEPOLIA_CHAIN_ID) {
    if (same(config.registryAddress, REMEDIATED_STACK.registry)) return {release: 'v1', superseded, registry: REMEDIATED_STACK.registry, coordinator: REMEDIATED_STACK.coordinator};
    return {release: 'legacy', superseded};
  }
  const local = readReviewerConfig('v1');
  return {release: 'local', superseded, ...(local && same(local.registryAddress, config.registryAddress) ? {registry: local.registryAddress, coordinator: local.coordinatorAddress} : {})};
}

/** Reviewer stack of the same release as this deployment. Unknown Sepolia addresses fall back to v1's guards. */
export function reviewerConfigFor(config: {chainId: number; registryAddress?: Address}): ReviewerConfig | null {
  return readReviewerConfig(releaseInfo(config).release === 'v2' ? 'v2' : 'v1');
}

export function v2Available(): boolean {return !!v2Deployment(configuredChainId());}

export type ReviewerTrust = 'trusted' | 'untrusted' | 'unknown';
/**
 * F8: a project uses TrustLaunch's Coordinator only when both its reviewer and its enrollmentRegistry are the
 * pair from the manifest. An address that was not read is 'unknown' and callers must block, never assume.
 * `enrollmentRegistry: null` means the escrow has no such getter, so it cannot be bound to the Coordinator.
 */
export function reviewerTrust(project: {reviewer?: Address; enrollmentRegistry?: Address | null}, stack: Pick<ReleaseInfo, 'registry' | 'coordinator'>): ReviewerTrust {
  if (!stack.registry || !stack.coordinator || !project.reviewer || project.enrollmentRegistry === undefined) return 'unknown';
  return project.enrollmentRegistry !== null && getAddress(project.reviewer) === getAddress(stack.coordinator)
    && getAddress(project.enrollmentRegistry) === getAddress(stack.registry) ? 'trusted' : 'untrusted';
}
export const untrustedReviewerText = () => t().untrustedReviewer;
export const unknownReviewerText = () => t().unknownReviewer;

export const supersededCreateText = () => t().supersededCreate;
export const supersededContributeText = () => t().supersededContribute;
export const v2NotDeployedText = () => t().v2NotDeployed;

const LIMITATIONS = 'https://github.com/tienmanh28/TrustLaunch/blob/main/docs/KNOWN_LIMITATIONS.md';
/** §4.3: v1 defects fixed by v2, linked to their public write-up (§9 and §1). */
export const V1_KNOWN_ISSUES = [
  {id: 'H1', get text() {return t().issueEnrollment;},
    href: `${LIMITATIONS}#9-funded-but-unenrolled-phase-3-escrow-locks-funds-g2-h1`},
  {id: 'M1', get text() {return t().issueSpacing;},
    href: `${LIMITATIONS}#1-milestone-deadline-spacing-m1`},
] as const;

/** Warning shown next to a project whose reviewer is not TrustLaunch's Coordinator; undefined when there is nothing to warn about. */
export function reviewerWarning(project: {reviewer?: Address; enrollmentRegistry?: Address | null}, info: ReleaseInfo): string | undefined {
  // Deployments before Phase 3 never had a Coordinator: a reviewer that was read is a plain account.
  if (info.release === 'legacy') return project.reviewer ? untrustedReviewerText() : unknownReviewerText();
  if (info.release === 'local' && !info.coordinator) return undefined;
  const trust = reviewerTrust(project, info);
  return trust === 'trusted' ? undefined : trust === 'untrusted' ? untrustedReviewerText() : unknownReviewerText();
}
